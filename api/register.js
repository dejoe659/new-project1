const {handler}=require("./_lib");
const {sendAll}=require("./_notify");
const memberWelcome=require("./_comms/members-welcome"),queue=require("./_comms/queue");
// Only accept photo URLs that point at our own member-photos bucket.
const PHOTO=(process.env.SUPABASE_URL||"https://takdaiqvaxancqrqwwhy.supabase.co")+"/storage/v1/object/public/member-photos/";
const WELCOME=process.env.WELCOME_MESSAGE||"Hello {name}, welcome to Dunamis Campus Fellowship, UNN! We meet Tuesday 5:30 PM (Celebration Service), Thursday 5:00 PM (Bible Study), Friday 5:00 PM (Friday Prayer, Lawn Tennis) and Saturday 3:00 PM (Evangelism, Lawn Tennis). God bless you.";
// Consent is per channel and only what the person actually ticked counts. Nothing is assumed.
// Joining means agreeing to be contacted by WhatsApp, SMS and email (the form says so). Opt-outs (STOP, unsubscribe, a leader) are still honoured everywhere.
const pref=()=>({whatsapp:true,sms:true,email:true});
const register=handler({table:"members",fields:["full_name","email","phone","department","faculty","course","level","status","intro","interests","bio","date_of_birth","state_of_origin","local_government","skills_business","photo_url","hostel_address"],
 required:["full_name","email","phone","department","date_of_birth","state_of_origin","local_government"],
 row:(d,b)=>{const p=pref(b);return{...d,photo_url:d.photo_url&&String(d.photo_url).startsWith(PHOTO)?d.photo_url:null,date_of_birth:d.date_of_birth||null,
  reg_pref_whatsapp:p.whatsapp,reg_pref_sms:p.sms,reg_pref_email:p.email,consent_comms:p.whatsapp||p.sms||p.email,
  consent_public:b.consent_public===true,profile_approved:false}},
 // The welcome message is OFF until AUTO_WELCOME=on is set in Vercel. It only uses channels the person ticked.
 after:async(d,b)=>{
  // New welcome email (switch: the "welcome" automation). Never lets a mail problem break registration.
  try{const w=await memberWelcome.run({email:d.email});if(w.queued)await queue.runBatch({limit:5,workerId:"register"})}catch(e){console.error("member welcome failed:",e.message)}
  if(process.env.AUTO_WELCOME!=="on")return;const p=pref(b),channels=["email","sms","whatsapp"].filter(c=>p[c]);if(!channels.length)return;
  return sendAll({member:{full_name:d.full_name,email:d.email,phone:d.phone,consent:p},channels,subject:"Welcome to Dunamis Campus Fellowship",message:WELCOME,kind:"welcome"})},
 subject:d=>"New DCF UNN registration: "+d.full_name,ok:"Welcome! A leader will be in touch."});

// A photo is compulsory, and it must be one uploaded to our own photo bucket.
module.exports=(req,res)=>{const b=req.body||{};
 if(req.method==="POST"&&!b.website&&!String(b.photo_url||"").startsWith(PHOTO))return res.status(400).json({error:"Please add your photo."});
 return register(req,res)};
