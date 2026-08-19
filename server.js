const express=require('express'); const QRCode=require('qrcode'); const Database=require('better-sqlite3'); const crypto=require('crypto'); const path=require('path'); require('dotenv').config();
const app=express(); app.use(express.json());

// --- Simple admin auth (protects check-in scanning and guest list) ---
function requireAdmin(req,res,next){
  const user=process.env.ADMIN_USER||'admin';
  const pass=process.env.ADMIN_PASSWORD;
  if(!pass){return res.status(500).send('ADMIN_PASSWORD haijawekwa kwenye .env');}
  const header=req.headers.authorization||'';
  const [scheme,encoded]=header.split(' ');
  if(scheme==='Basic'&&encoded){
    const [u,p]=Buffer.from(encoded,'base64').toString().split(':');
    const userOk=u===user;
    const passOk=p&&p.length===pass.length&&crypto.timingSafeEqual(Buffer.from(p),Buffer.from(pass));
    if(userOk&&passOk) return next();
  }
  res.set('WWW-Authenticate','Basic realm="Wedding Admin"');
  return res.status(401).send('Unahitaji kuingia (login) kufikia ukurasa huu.');
}

// Protected routes must be declared BEFORE the static file server
app.get('/verify.html',requireAdmin,(req,res)=>res.sendFile(path.join(__dirname,'public','verify.html')));
app.get('/api/guests',requireAdmin,(req,res)=>{res.json(db.prepare('SELECT id,name,phone,type,amount,status,checked_in,transaction_id,created_at FROM guests ORDER BY id DESC').all())});
app.post('/api/checkin/:token',requireAdmin,(req,res)=>{const g=db.prepare('SELECT * FROM guests WHERE token=?').get(req.params.token);if(!g)return res.status(404).json({error:'QR haipo'});if(g.status!=='PAID')return res.status(400).json({error:'Kadi haijalipiwa',valid:false});if(g.checked_in)return res.status(409).json({error:'Kadi hii tayari imetumika kuingia',valid:false});db.prepare('UPDATE guests SET checked_in=1 WHERE token=?').run(req.params.token);res.json({ok:true,message:'Kadi imethibitishwa',guest:g.name})});

app.use(express.static('public'));
const db=new Database('wedding.db');
db.exec(`CREATE TABLE IF NOT EXISTS guests(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT NOT NULL,phone TEXT NOT NULL,type TEXT NOT NULL,amount INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'PENDING',token TEXT UNIQUE NOT NULL,transaction_id TEXT,checked_in INTEGER NOT NULL DEFAULT 0,created_at TEXT DEFAULT CURRENT_TIMESTAMP)`);
const prices={single:60000,double:100000};
app.post('/api/orders',async(req,res)=>{try{const {name,phone,type}=req.body;if(!name||!phone||!prices[type])return res.status(400).json({error:'Jina, namba na aina ya kadi vinahitajika.'}); const token=crypto.randomBytes(18).toString('hex'); const r=db.prepare('INSERT INTO guests(name,phone,type,amount,status,token) VALUES(?,?,?,?,?,?)').run(name,phone,type,prices[type], 'PENDING',token); const id=r.lastInsertRowid; /* TODO: call payment provider here after merchant credentials are supplied */ res.json({id,amount:prices[type],status:'PENDING',token,checkoutUrl:`/pay.html?id=${id}`});}catch(e){res.status(500).json({error:e.message})}});
app.get('/api/orders/:id',(req,res)=>{const g=db.prepare('SELECT id,name,type,amount,status,token,checked_in,transaction_id,created_at FROM guests WHERE id=?').get(req.params.id);if(!g)return res.status(404).json({error:'Kadi haipo'});res.json(g)});
app.get('/api/card/:token',async(req,res)=>{const g=db.prepare('SELECT id,name,type,amount,status,checked_in,token FROM guests WHERE token=?').get(req.params.token);if(!g)return res.status(404).json({valid:false,message:'QR haijatambulika'});res.json({valid:g.status==='PAID',checkedIn:!!g.checked_in,guest:g.name,type:g.type,amount:g.amount,token:g.token,status:g.status,id:g.id})});
// Demo-only endpoint: lets you simulate a successful payment. Disable/remove before production.
app.post('/api/demo/pay/:id',(req,res)=>{const g=db.prepare('SELECT * FROM guests WHERE id=?').get(req.params.id);if(!g)return res.status(404).json({error:'Order haipo'});const tx='DEMO-'+Date.now();db.prepare('UPDATE guests SET status=\'PAID\',transaction_id=? WHERE id=?').run(tx,g.id);res.json({ok:true,transaction_id:tx})});
app.get('/api/qr/:token',async(req,res)=>{try{const url=`${process.env.BASE_URL||'http://localhost:3000'}/verify.html?token=${req.params.token}`;res.type('png').send(await QRCode.toBuffer(url,{width:700,margin:2}));}catch(e){res.status(500).end()}});
app.post('/api/payment/callback',(req,res)=>{ // Provider webhook entry point. Validate signature according to your provider docs before updating.
  const {token,status,transaction_id}=req.body||{}; if(!token)return res.status(400).json({error:'token missing'}); if(status==='PAID'||status==='SUCCESS'){db.prepare('UPDATE guests SET status=\'PAID\',transaction_id=? WHERE token=?').run(transaction_id||null,token);} res.json({ok:true});
});
app.listen(process.env.PORT||3000,()=>console.log('Wedding QR system running'));
