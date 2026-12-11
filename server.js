require("dotenv").config();
const express = require("express");
const session = require("express-session");
const SQLiteStore = require("connect-sqlite3")(session);
const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");
const helmet = require("helmet");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const multer = require("multer");

const app = express();
app.set("trust proxy", 1);
const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
fs.mkdirSync(DATA_DIR, { recursive: true });
const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });
const db = new Database(path.join(DATA_DIR, "onnightt.sqlite"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(`
CREATE TABLE IF NOT EXISTS users (
 id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL,
 password_hash TEXT NOT NULL, full_name TEXT DEFAULT '', phone TEXT DEFAULT '', email TEXT DEFAULT '', role TEXT NOT NULL DEFAULT 'member',
 points INTEGER NOT NULL DEFAULT 0, money_balance INTEGER NOT NULL DEFAULT 0,
 locked INTEGER NOT NULL DEFAULT 0, frozen INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS votes (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id),
 group_no INTEGER NOT NULL, choice TEXT NOT NULL, points INTEGER NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS requests (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id),
 kind TEXT NOT NULL, amount INTEGER NOT NULL, note TEXT DEFAULT '',
 status TEXT NOT NULL DEFAULT 'pending', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS bank_accounts (
 user_id INTEGER PRIMARY KEY REFERENCES users(id),
 bank_name TEXT DEFAULT '', account_name TEXT DEFAULT '', account_number TEXT DEFAULT ''
);
CREATE TABLE IF NOT EXISTS notices (
 id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, body TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS content_items (
 id INTEGER PRIMARY KEY AUTOINCREMENT, section TEXT NOT NULL, title TEXT NOT NULL,
 body TEXT DEFAULT '', image_url TEXT DEFAULT '', video_url TEXT DEFAULT '',
 link_url TEXT DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS incidents (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER REFERENCES users(id),
 username TEXT DEFAULT '', message TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS ledger (
 id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id),
 kind TEXT NOT NULL, amount INTEGER NOT NULL, note TEXT DEFAULT '',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`);

// Add profile columns safely only after the users table exists.
const userColumns = new Set(db.prepare("PRAGMA table_info(users)").all().map(c => c.name));
for (const [name, type] of [["full_name", "TEXT DEFAULT ''"], ["phone", "TEXT DEFAULT ''"], ["email", "TEXT DEFAULT ''"]]) {
  if (!userColumns.has(name)) db.exec(`ALTER TABLE users ADD COLUMN ${name} ${type}`);
}

const adminName = process.env.ADMIN_USERNAME || "admin";
const adminPass = process.env.ADMIN_PASSWORD || "";
if (adminPass && !db.prepare("SELECT id FROM users WHERE username=?").get(adminName)) {
  db.prepare("INSERT INTO users(username,password_hash,role) VALUES(?,?, 'admin')")
    .run(adminName, bcrypt.hashSync(adminPass, 12));
}
if (!db.prepare("SELECT id FROM notices LIMIT 1").get()) {
  db.prepare("INSERT INTO notices(title,body) VALUES(?,?)").run(
    "Chào mừng đến với ONNIGHTT", "Đẳng cấp – Uy tín – Bền vững. Bảo mật – An toàn."
  );
}
const seed = db.prepare("INSERT INTO content_items(section,title,body) VALUES(?,?,?)");
if (!db.prepare("SELECT id FROM content_items LIMIT 1").get()) {
  [
    ["city","Hà Nội","Không gian giao lưu và chia sẻ tại Hà Nội."],
    ["city","TP. Hồ Chí Minh","Không gian giao lưu và chia sẻ tại TP. Hồ Chí Minh."],
    ["city","Đà Nẵng","Không gian giao lưu và chia sẻ tại Đà Nẵng."],
    ["city","Phú Thọ","Không gian giao lưu và chia sẻ tại Phú Thọ."],
    ["cinema","Khu nội dung 01","Thêm mô tả và đường dẫn video tại Admin."],
    ["cinema","Khu nội dung 02","Thêm mô tả và đường dẫn video tại Admin."]
  ].forEach(x=>seed.run(...x));
}

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false }));
app.use(session({
  store: new SQLiteStore({ db: "sessions.sqlite", dir: DATA_DIR }),
  secret: process.env.SESSION_SECRET || "CHANGE_THIS_SESSION_SECRET_BEFORE_DEPLOYMENT_123456789",
  resave: false, saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 1000*60*60*12 }
}));
app.use((req,res,next)=>{ if(req.path === "/admin.html") return res.redirect("/admin"); next(); });
app.use(express.static(path.join(__dirname, "public"), { index: false }));
app.use("/uploads", express.static(UPLOAD_DIR, { fallthrough: false, maxAge: "7d" }));

function currentUser(req) {
  if (!req.session.userId) return null;
  return db.prepare("SELECT id,username,full_name,phone,email,role,points,money_balance,locked,frozen,created_at FROM users WHERE id=?")
    .get(req.session.userId) || null;
}
function auth(req,res,next) {
  const u=currentUser(req);
  if (!u) return res.status(401).json({error:"Vui lòng đăng nhập."});
  if (u.locked || u.frozen) {
    req.session.destroy(()=>{});
    return res.status(403).json({error:u.locked?"Tài khoản đã bị khóa.":"Tài khoản đang bị đóng băng."});
  }
  req.user=u; next();
}
function admin(req,res,next) {
  if (!req.user || req.user.role!=="admin") return res.status(403).json({error:"Bạn không có quyền Admin."});
  next();
}
function clean(v,max=1000){return String(v??"").trim().slice(0,max);}
function positiveInt(v){const n=Number(v);return Number.isSafeInteger(n)&&n>0?n:0;}
function sendError(res,e){res.status(400).json({error:e.message||"Dữ liệu không hợp lệ."});}

app.get("/login.html",(req,res)=>res.sendFile(path.join(__dirname,"public","login.html")));
app.get("/forgot.html",(req,res)=>res.sendFile(path.join(__dirname,"public","forgot.html")));
app.get("/",(req,res)=>{
 const u=currentUser(req);
 if(!u || u.locked || u.frozen) return res.redirect("/login.html");
 res.sendFile(path.join(__dirname,"public","index.html"));
});
app.get("/admin",(req,res)=>{
 const u=currentUser(req);
 if(!u || u.locked || u.frozen) return res.redirect("/login.html");
 if(u.role!=="admin") return res.redirect("/");
 res.sendFile(path.join(__dirname,"public","admin.html"));
});

app.get("/api/me",(req,res)=>{
 const u=currentUser(req);
 if(!u) return res.json({user:null});
 if(u.locked||u.frozen){req.session.destroy(()=>{});return res.status(403).json({error:"Tài khoản không được phép truy cập."});}
 res.json({user:u});
});
app.post("/api/register",(req,res)=>{
 const username=clean(req.body.username,30), password=String(req.body.password||"");
 const fullName=clean(req.body.full_name,100), phone=clean(req.body.phone,30), email=clean(req.body.email,150);
 if(!/^[a-zA-Z0-9_.-]{4,30}$/.test(username)) return res.status(400).json({error:"Tên tài khoản 4–30 ký tự, chỉ dùng chữ, số, dấu chấm, gạch dưới hoặc gạch ngang."});
 if(password.length<10) return res.status(400).json({error:"Mật khẩu phải có ít nhất 10 ký tự."});
 if(email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({error:"Email không hợp lệ."});
 try{
  const info=db.prepare("INSERT INTO users(username,password_hash,full_name,phone,email) VALUES(?,?,?,?,?)").run(username,bcrypt.hashSync(password,12),fullName,phone,email);
  req.session.userId=info.lastInsertRowid; res.json({ok:true});
 }catch(e){res.status(400).json({error:"Tên tài khoản đã tồn tại."});}
});
app.post("/api/login", (req,res)=>{
 const username=clean(req.body.username,30), password=String(req.body.password||"");
 const u=db.prepare("SELECT * FROM users WHERE username=?").get(username);
 if(!u || !bcrypt.compareSync(password,u.password_hash)) return res.status(401).json({error:"Tên tài khoản hoặc mật khẩu không đúng."});
 if(u.locked||u.frozen) return res.status(403).json({error:u.locked?"Tài khoản đã bị khóa.":"Tài khoản đang bị đóng băng."});
 req.session.regenerate(err=>{
  if(err)return res.status(500).json({error:"Không thể tạo phiên đăng nhập."});
  req.session.userId=u.id; res.json({ok:true,role:u.role});
 });
});
app.post("/api/logout",(req,res)=>req.session.destroy(()=>res.json({ok:true})));
app.post("/api/forgot",(req,res)=>{
 const username=clean(req.body.username,30), message=clean(req.body.message,500);
 if(!username || !message) return res.status(400).json({error:"Vui lòng nhập tên tài khoản và thông tin xác minh/liên hệ."});
 db.prepare("INSERT INTO incidents(user_id,username,message) VALUES((SELECT id FROM users WHERE username=?),?,?)")
  .run(username,username,"Yêu cầu hỗ trợ quên mật khẩu: "+message);
 res.json({ok:true,message:"Đã gửi yêu cầu đến Admin. Chưa có chức năng tự gửi OTP/email; Admin sẽ xác minh thủ công."});
});

app.get("/api/content",auth,(req,res)=>{
 res.json({
  notices:db.prepare("SELECT * FROM notices ORDER BY id DESC").all(),
  cities:db.prepare("SELECT * FROM content_items WHERE section='city' ORDER BY id DESC").all(),
  cinema:db.prepare("SELECT * FROM content_items WHERE section='cinema' ORDER BY id DESC").all(),
  featured:db.prepare("SELECT * FROM content_items WHERE section='featured' ORDER BY id DESC LIMIT 4").all(),
  support:db.prepare("SELECT * FROM content_items WHERE section='support' ORDER BY id DESC").all(),
  intro:db.prepare("SELECT * FROM content_items WHERE section='intro' ORDER BY id DESC").all()
 });
});
app.get("/api/history",auth,(req,res)=>{
 res.json({
  votes:db.prepare("SELECT * FROM votes WHERE user_id=? ORDER BY id DESC LIMIT 100").all(req.user.id),
  requests:db.prepare("SELECT * FROM requests WHERE user_id=? ORDER BY id DESC LIMIT 100").all(req.user.id),
  ledger:db.prepare("SELECT * FROM ledger WHERE user_id=? ORDER BY id DESC LIMIT 100").all(req.user.id)
 });
});
app.get("/api/bank",auth,(req,res)=>{
 res.json(db.prepare("SELECT bank_name,account_name,account_number FROM bank_accounts WHERE user_id=?").get(req.user.id)||{bank_name:"",account_name:"",account_number:""});
});
app.put("/api/bank",auth,(req,res)=>{
 db.prepare(`INSERT INTO bank_accounts(user_id,bank_name,account_name,account_number) VALUES(?,?,?,?)
 ON CONFLICT(user_id) DO UPDATE SET bank_name=excluded.bank_name,account_name=excluded.account_name,account_number=excluded.account_number`)
 .run(req.user.id,clean(req.body.bank_name,100),clean(req.body.account_name,100),clean(req.body.account_number,50));
 res.json({ok:true});
});
app.post("/api/vote",auth,(req,res)=>{
 const group=Number(req.body.group), choice=clean(req.body.choice,20).toUpperCase(), amount=positiveInt(req.body.amount);
 if(![1,2,3].includes(group)||!["SEXY","LADY","GREAT","COOL"].includes(choice)||!amount)
  return res.status(400).json({error:"Nhóm, lựa chọn hoặc số điểm không hợp lệ."});
 const tx=db.transaction(()=>{
  const u=db.prepare("SELECT points FROM users WHERE id=?").get(req.user.id);
  if(!u||u.points<amount) throw new Error("Số điểm khả dụng không đủ.");
  db.prepare("UPDATE users SET points=points-? WHERE id=?").run(amount,req.user.id);
  db.prepare("INSERT INTO votes(user_id,group_no,choice,points) VALUES(?,?,?,?)").run(req.user.id,group,choice,amount);
  db.prepare("INSERT INTO ledger(user_id,kind,amount,note) VALUES(?,?,?,?)").run(req.user.id,"vote",-amount,`Vote ${group} - ${choice}`);
 });
 try{tx();res.json({ok:true,points:db.prepare("SELECT points FROM users WHERE id=?").get(req.user.id).points});}catch(e){sendError(res,e);}
});
app.post("/api/request",(req,res,next)=>auth(req,res,next),(req,res)=>{
 const kind=clean(req.body.kind,20), amount=positiveInt(req.body.amount), note=clean(req.body.note,300);
 if(!["deposit","withdraw"].includes(kind)||!amount) return res.status(400).json({error:"Loại yêu cầu hoặc số tiền không hợp lệ."});
 if(kind==="withdraw" && amount>req.user.points) return res.status(400).json({error:"Số điểm khả dụng không đủ để yêu cầu rút."});
 db.prepare("INSERT INTO requests(user_id,kind,amount,note) VALUES(?,?,?,?)").run(req.user.id,kind,amount,note);
 res.json({ok:true,message:"Đã gửi yêu cầu. Chờ Admin xử lý."});
});
app.post("/api/incident",auth,(req,res)=>{
 const message=clean(req.body.message,1000);
 if(message.length<5)return res.status(400).json({error:"Nội dung báo lỗi quá ngắn."});
 db.prepare("INSERT INTO incidents(user_id,username,message) VALUES(?,?,?)").run(req.user.id,req.user.username,message);
 res.json({ok:true});
});

app.get("/api/admin/overview",auth,admin,(req,res)=>{
 res.json({
  users:db.prepare("SELECT u.id,u.username,u.full_name,u.phone,u.email,u.role,u.points,u.money_balance,u.locked,u.frozen,u.created_at,COALESCE(b.bank_name, '') AS bank_name,COALESCE(b.account_name, '') AS account_name,COALESCE(b.account_number, '') AS account_number FROM users u LEFT JOIN bank_accounts b ON b.user_id=u.id ORDER BY u.id DESC").all(),
  requests:db.prepare("SELECT r.*,u.username FROM requests r JOIN users u ON u.id=r.user_id ORDER BY r.id DESC").all(),
  incidents:db.prepare("SELECT * FROM incidents ORDER BY id DESC").all(),
  notices:db.prepare("SELECT * FROM notices ORDER BY id DESC").all(),
  content:db.prepare("SELECT * FROM content_items ORDER BY section,id DESC").all(),
  votes:db.prepare("SELECT v.*,u.username FROM votes v JOIN users u ON u.id=v.user_id ORDER BY v.id DESC LIMIT 500").all(),
  ledger:db.prepare("SELECT l.*,u.username FROM ledger l JOIN users u ON u.id=l.user_id ORDER BY l.id DESC LIMIT 500").all()
 });
});
app.patch("/api/admin/users/:id",auth,admin,(req,res)=>{
 const id=positiveInt(req.params.id); const u=db.prepare("SELECT * FROM users WHERE id=?").get(id);
 if(!u)return res.status(404).json({error:"Không tìm thấy thành viên."});
 if(u.role==="admin" && id!==req.user.id)return res.status(400).json({error:"Không thể thay đổi tài khoản Admin khác."});
 const locked=req.body.locked===undefined?u.locked:(req.body.locked?1:0);
 const frozen=req.body.frozen===undefined?u.frozen:(req.body.frozen?1:0);
 const points=req.body.points===undefined?u.points:Number(req.body.points);
 if(!Number.isSafeInteger(points)||points<0)return res.status(400).json({error:"Số điểm không hợp lệ."});
 db.prepare("UPDATE users SET locked=?,frozen=?,points=? WHERE id=?").run(locked,frozen,points,id);
 if(req.body.points!==undefined && points!==u.points)
  db.prepare("INSERT INTO ledger(user_id,kind,amount,note) VALUES(?,?,?,?)").run(id,"admin_adjust",points-u.points,"Admin điều chỉnh điểm");
 res.json({ok:true});
});
app.patch("/api/admin/users/:id/password",auth,admin,(req,res)=>{
 const id=positiveInt(req.params.id), password=String(req.body.password||"");
 if(password.length<10)return res.status(400).json({error:"Mật khẩu mới phải có ít nhất 10 ký tự."});
 const result=db.prepare("UPDATE users SET password_hash=? WHERE id=?").run(bcrypt.hashSync(password,12),id);
 if(!result.changes)return res.status(404).json({error:"Không tìm thấy thành viên."});
 res.json({ok:true});
});
app.put("/api/admin/users/:id/profile",auth,admin,(req,res)=>{
 const id=positiveInt(req.params.id);
 if(!db.prepare("SELECT id FROM users WHERE id=?").get(id))return res.status(404).json({error:"Không tìm thấy thành viên."});
 const fullName=clean(req.body.full_name,100), phone=clean(req.body.phone,30), email=clean(req.body.email,150);
 if(email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return res.status(400).json({error:"Email không hợp lệ."});
 db.prepare("UPDATE users SET full_name=?,phone=?,email=? WHERE id=?").run(fullName,phone,email,id);
 res.json({ok:true});
});
app.put("/api/admin/users/:id/bank",auth,admin,(req,res)=>{
 const id=positiveInt(req.params.id);
 if(!db.prepare("SELECT id FROM users WHERE id=?").get(id))return res.status(404).json({error:"Không tìm thấy thành viên."});
 db.prepare(`INSERT INTO bank_accounts(user_id,bank_name,account_name,account_number) VALUES(?,?,?,?)
 ON CONFLICT(user_id) DO UPDATE SET bank_name=excluded.bank_name,account_name=excluded.account_name,account_number=excluded.account_number`)
 .run(id,clean(req.body.bank_name,100),clean(req.body.account_name,100),clean(req.body.account_number,50));
 res.json({ok:true});
});
app.post("/api/admin/requests/:id",auth,admin,(req,res)=>{
 const id=positiveInt(req.params.id), action=clean(req.body.action,20);
 const r=db.prepare("SELECT * FROM requests WHERE id=?").get(id);
 if(!r||r.status!=="pending")return res.status(400).json({error:"Yêu cầu không tồn tại hoặc đã xử lý."});
 if(!["approve","reject","paid"].includes(action))return res.status(400).json({error:"Thao tác không hợp lệ."});
 if(action==="paid" && r.kind!=="withdraw")return res.status(400).json({error:"Chỉ xác nhận đã chuyển cho yêu cầu rút."});
 const tx=db.transaction(()=>{
  if(action==="approve" && r.kind==="deposit"){
   db.prepare("UPDATE users SET points=points+? WHERE id=?").run(r.amount,r.user_id);
   db.prepare("INSERT INTO ledger(user_id,kind,amount,note) VALUES(?,?,?,?)").run(r.user_id,"deposit",r.amount,"Admin duyệt nạp điểm");
  }
  if(action==="paid" && r.kind==="withdraw"){
   const u=db.prepare("SELECT points FROM users WHERE id=?").get(r.user_id);
   if(u.points<r.amount)throw new Error("Số điểm hiện không đủ.");
   db.prepare("UPDATE users SET points=points-? WHERE id=?").run(r.amount,r.user_id);
   db.prepare("INSERT INTO ledger(user_id,kind,amount,note) VALUES(?,?,?,?)").run(r.user_id,"withdraw",-r.amount,"Admin xác nhận đã xử lý rút điểm");
  }
  db.prepare("UPDATE requests SET status=? WHERE id=?").run(action==="reject"?"rejected":action==="paid"?"paid":"approved",id);
 });
 try{tx();res.json({ok:true});}catch(e){sendError(res,e);}
});
app.post("/api/admin/notices",auth,admin,(req,res)=>{
 const title=clean(req.body.title,150),body=clean(req.body.body,3000);
 if(!title||!body)return res.status(400).json({error:"Thiếu tiêu đề hoặc nội dung."});
 const info=db.prepare("INSERT INTO notices(title,body) VALUES(?,?)").run(title,body);res.json({ok:true,id:info.lastInsertRowid});
});
app.delete("/api/admin/notices/:id",auth,admin,(req,res)=>{
 db.prepare("DELETE FROM notices WHERE id=?").run(positiveInt(req.params.id));res.json({ok:true});
});
const imageUpload = multer({
 storage: multer.memoryStorage(),
 limits: { fileSize: 5 * 1024 * 1024 },
 fileFilter: (req,file,cb) => {
  const allowed = ["image/jpeg","image/png","image/webp","image/gif"];
  cb(allowed.includes(file.mimetype) ? null : new Error("Chỉ chấp nhận ảnh JPG, PNG, WEBP hoặc GIF."), allowed.includes(file.mimetype));
 }
});
app.post("/api/admin/upload",auth,admin,(req,res)=>{
 imageUpload.single("image")(req,res,err=>{
  if(err)return res.status(400).json({error:err.message || "Không thể tải ảnh."});
  if(!req.file)return res.status(400).json({error:"Vui lòng chọn ảnh."});
  const ext = ({"image/jpeg":".jpg","image/png":".png","image/webp":".webp","image/gif":".gif"})[req.file.mimetype];
  const name = crypto.randomBytes(16).toString("hex") + ext;
  fs.writeFileSync(path.join(UPLOAD_DIR,name),req.file.buffer);
  res.json({ok:true,url:"/uploads/"+name});
 });
});
app.post("/api/admin/content",auth,admin,(req,res)=>{
 const section=clean(req.body.section,20),title=clean(req.body.title,150);
 if(!["city","cinema","featured","support","intro"].includes(section)||!title)return res.status(400).json({error:"Danh mục hoặc tiêu đề không hợp lệ."});
 const info=db.prepare("INSERT INTO content_items(section,title,body,image_url,video_url,link_url) VALUES(?,?,?,?,?,?)")
 .run(section,title,clean(req.body.body,3000),clean(req.body.image_url,1000),clean(req.body.video_url,1000),clean(req.body.link_url,1000));
 res.json({ok:true,id:info.lastInsertRowid});
});
app.put("/api/admin/content/:id",auth,admin,(req,res)=>{
 const id=positiveInt(req.params.id),title=clean(req.body.title,150);
 if(!title)return res.status(400).json({error:"Cần tiêu đề."});
 db.prepare("UPDATE content_items SET title=?,body=?,image_url=?,video_url=?,link_url=? WHERE id=?")
 .run(title,clean(req.body.body,3000),clean(req.body.image_url,1000),clean(req.body.video_url,1000),clean(req.body.link_url,1000),id);
 res.json({ok:true});
});
app.delete("/api/admin/content/:id",auth,admin,(req,res)=>{
 db.prepare("DELETE FROM content_items WHERE id=?").run(positiveInt(req.params.id));res.json({ok:true});
});
app.patch("/api/admin/incidents/:id",auth,admin,(req,res)=>{
 db.prepare("UPDATE incidents SET status=? WHERE id=?").run(clean(req.body.status,20)==="resolved"?"resolved":"in_progress",positiveInt(req.params.id));res.json({ok:true});
});

app.get("*",(req,res)=>res.redirect("/login.html"));
app.listen(PORT,()=>console.log(`ONNIGHTT running on ${PORT}`));
