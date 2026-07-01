// ============================================================
//  cards.js — Card Database
//  ไม่ขึ้นกับไฟล์ใด · เพิ่มการ์ดใหม่ที่นี่เท่านั้น
// ============================================================
import { SKILL } from '../core/config.js';

export const cardDB = [
  { id:1,  name:"Goblin",   hp:300,  atk:150, waitTime:2, stars:1, image:"https://i.postimg.cc/tCkDpygS/b699f533da1b9c729a446f7521186312.webp",  skills:[{id:SKILL.PIERCE,    name:"🗡️ เจาะเกราะ", desc:"ตีทะลุเข้าหน้าฮีโร่ 50%"}] },
  { id:2,  name:"Hellhound",hp:450,  atk:250, waitTime:2, stars:2, image:"https://i.postimg.cc/pXs7kKKf/9d17994d-4035-4cf3-8493-bf4412b9d28d.jpg",  skills:[{id:SKILL.FIRE_BREATH,         name:"🔥 พ่นไฟ", desc:"ยิงลูกไฟทำดาเมจ 100 ก่อนพุ่งชน"}] },
  { id:3,  name:"Artemis",  hp:600,  atk:350, waitTime:3, stars:3, image:"https://i.postimg.cc/Gpdy2TSg/a475e71e-0f52-42ec-bff2-6b2b81fad58a.jpg",  skills:[{id:SKILL.TWIN_SHOT,        name:"🏹 ยิงแฝด", desc:"โจมตี 2 ครั้ง"},{id:SKILL.DODGE,name:"💨 หลบหลีก", desc:"โอกาส 50% หลบดาเมจ"}] },
  { id:4,  name:"Ares",     hp:800,  atk:400, waitTime:4, stars:4, image:"https://i.postimg.cc/Px1PhXd8/1966f728-8f4c-4bf8-b436-f214325d3a6c.jpg",  skills:[{id:SKILL.SPLASH,     name:"⚔️ ตีกระจาย", desc:"โดนข้างๆ 50%"},{id:SKILL.REFLECT,name:"🛡️ สะท้อน", desc:"สะท้อนดาเมจ 50%"},{id:SKILL.RAGE,name:"💢 คลุ้มคลั่ง", desc:"โจมตีแล้ว ATK+50"}] },
  { id:5,  name:"Titan",    hp:1200, atk:500, waitTime:6, stars:5, image:"https://i.postimg.cc/Rhf1k5YZ/42e365f9-ad0d-4f18-a1d2-10af673a512f.jpg",  skills:[{id:SKILL.STONE_ARMOR, name:"🛡️ Shield of Protection", desc:"ลดดาเมจรับ 350"},{id:SKILL.REGEN,name:"⚒️ Tempered Resolve", desc:"เมื่อรับดาเมจหลังลดแล้ว 0-300: เพิ่ม ATK +50 และ Max HP +200 ต่อฮิต"},{id:SKILL.STUN,name:"⚔️ Guarded Wrath", desc:"เมื่อรับดาเมจหลังลดแล้ว 0-300: การโจมตีครั้งถัดไป +200 ดาเมจ (ไม่ซ้อนทับ)"}] },
  { id:97, name:"Chrono Arbiter", hp:880, atk:390, waitTime:5, stars:6, isUR:true, image:"https://i.postimg.cc/kGTRNFMP/8cc2d32e-471d-4222-b59e-d978217ae905.jpg",
    skills:[
      {id:SKILL.TEMPORAL_SUMMON,    name:"⏳ Temporal Summon",    desc:"ก่อนโจมตี: เรียกการ์ดพันธมิตร Wait สูงสุดจากมือลงสนาม + มอบโล่กันกายภาพ 1 ฮิต"},
      {id:SKILL.RESTORATION,  name:"💖 Restoration Pulse",  desc:"หลังโจมตี: ฟื้นฟู HP และบัพ ATK ให้พันธมิตร 2 ตัวที่ HP ต่ำสุด 150% ของ ATK (ทะลุค่า base)"},
      {id:SKILL.FINAL_JUDGEMENT,    name:"⚰️ Final Judgement",    desc:"ตาย: ฆ่าศัตรู ATK สูงสุดทันที (ห้ามป้องกัน/ห้ามชุบชีวิต)"}
    ]
  },
  { id:98, name:"Chronovex Rift Conductor", hp:800, atk:400, waitTime:5, stars:6, isUR:true, image:"https://i.postimg.cc/zfvWgthR/2c78b3fd-d165-46a2-b035-7eb71d6d7d28.jpg",
    skills:[
      {id:SKILL.RIFT_DEPLOY,        name:"🌀 Rift Deployment",        desc:"เริ่มเกม: วาร์ปลงสนาม + อัญเชิญการ์ด Wait สูงสุด"},
      {id:SKILL.TEMPORAL_ACCEL,  name:"⏳ Temporal Acceleration",  desc:"ลด CD มือ 1, บัฟเพื่อน ATK/HP +10%"},
      {id:SKILL.GRAVE_CONTRACT,         name:"📜 Grave Contract",         desc:"เมื่อตาย: ฮีลเพื่อน +500 + ชุบชีวิตการ์ด ATK สูงสุด"},
      {id:SKILL.RIFT_ANCHOR,            name:"🛡️ Rift Anchor",            desc:"หากยังมีการ์ดเพื่อนบนสนาม จะไม่ตกเป็นเป้าโจมตีธรรมดา"}
    ]
  },
  { id:99, name:"Abyssal Lord", hp:500, atk:500, waitTime:5, stars:6, isUR:true, image:"https://i.postimg.cc/KvkDTLcP/e3d314c0-5428-4f01-bad7-06d25ab6f4fa.jpg",
    skills:[
      {id:SKILL.SOUL_RIP,           name:"💀 Soul Rip",           desc:"สร้าง Clone ศัตรูสุ่ม จำกัด 2 ตัวต่อเกม โคลนตายระเบิดเป้า HP สูงสุด 50% ATK"},
      {id:SKILL.CRIMSON_FRENZY,     name:"🩸 Crimson Frenzy",     desc:"Blood Armor cap 200 | โดนตีได้ Blood Stack, ครบ 3 → Blood Nova AOE 100% ATK (ต้องมีศัตรู ≥2), แปลงดาเมจรวมเป็น MaxHP 8% / ATK 5%"},
      {id:SKILL.ECHOES, name:"🌌 Echoes of Oblivion", desc:"ติดตัว: เมื่อมีการ์ดฝ่ายใดก็ตามตาย ได้ ATK +50 และ MaxHP +100"}
    ]
  },
  { id:100, name:"Aeternus of Undying", hp:1500, atk:300, waitTime:6, stars:6, isUR:true, image:"https://i.postimg.cc/C17hNmYH/82f3cd3d-3bd1-46af-8d29-16f82bb24167.jpg",
    skills:[
      {id:SKILL.ASHEN_REBIRTH,   name:"🔥 Ashen Rebirth",   desc:"คืนชีพ 1 ครั้ง (HP 100%)"},
      {id:SKILL.GRAVE_DOMAIN,    name:"🪦 Grave Domain",    desc:"ออร่าติดตัว: ตัวเองได้รับดาเมจทุกอย่างเบาลง 35%"},
      {id:SKILL.IMMORTAL_TYRANT, name:"👑 Immortal Tyrant", desc:"เสีย HP ทุก 20% ได้ Soul Fragment ครบ 4: ฟื้น HP +30% ATK +10% แล้ว AOE 200%"}
    ]
  },
  { id:101, name:"Ghost Zero", hp:950, atk:420, waitTime:6, stars:6, isUR:true, image:"https://i.postimg.cc/qvRq32d8/732c2394-755d-43d5-af08-578719af29c4.jpg",
    skills:[
      {id:SKILL.SHADOW_PROTOCOL, name:"👻 Shadow Protocol", desc:"ลงสนาม: เข้าสู่ Stealth 2 เทิร์น | เมื่อ Stealth สิ้นสุด โจมตี ×2.0 Crit"},
      {id:SKILL.AIRSTRIKE,  name:"🚀 Airstrike Omega",  desc:"ชาร์จ 3 เทิร์น → AOE 100% ATK ทะลุเกราะ ไม่ทำงานหากมีการ์ดศัตรู < 2"},
      {id:SKILL.IRON_SENTINEL,    name:"🛡️ Iron Sentinel",    desc:"ดาเมจ/ครั้ง ≤150 | Battle Hardened ATK+50/hit (สูงสุด 7)"}
    ]
  },
  { id:102, name:"Tyrant of the Fallen", hp:900, atk:450, waitTime:6, stars:6, isUR:true, image:"https://i.postimg.cc/BbkckYvb/1aaf4207-c764-481c-b88d-92575a364df1.jpg",
    skills:[
      {id:SKILL.DEVOUR_WEAK,       name:"💀 Devour the Weak",       desc:"ลงสนาม/ถูกเรียกด้วย Temporal Summon หรือ Grave Contract: ทำลายศัตรู ATK ต่ำสุด → ATK/HP +200% แล้วโจมตีทันที"},
      {id:SKILL.POWER_FALLEN, name:"⚡ Power from the Fallen",  desc:"ทำลายศัตรู: ATK +20%, ฮีล HP 20%"},
      {id:SKILL.HUNTER_AURA,         name:"🦁 Hunter's Aura",          desc:"ศัตรู >2 ใบ: ATK +20% | >3 ใบ: +30% | >5 ใบ: +50% (toggle)"}
    ]
  },
  { id:104, name:"Kael'thuz", hp:1100, atk:444, waitTime:6, stars:6, isUR:true, image:"https://i.postimg.cc/Wb5TMGVW/c885d521-ba6d-4138-89e2-c886c0728494.jpg",
    skills:[
      { id:SKILL.HELLFIRE_BRAND,     name:"🔥 Hellfire Brand",     desc:"ต้นเทิร์น: เวทไฟ 3 เป้า 100% ATK ติดสัญลักษณ์ ⛓️" },
      { id:SKILL.CHAIN_TORMENT,   name:"⛓️ Chain of Torment",   desc:"Passive: ศัตรูที่ติด ⛓️ ถูก Seal — ห้ามสกิลทั้งหมด 1 เทิร์น" },
      { id:SKILL.GUILLOTINE, name:"🪓 Abyssal Guillotine", desc:"จบเทิร์น: Exile ศัตรูที่ติด ⛓️ และ HP < 25%" },
      { id:SKILL.SOUL_HARVEST,       name:"💀 Soul Harvest",       desc:"Exile → HP เต็ม + ATK/HP+300 ถาวร + โล่อมตะ 1 hit" },
    ]
  },
  { id:103, name:"Void Dragon", hp:1300, atk:360, waitTime:6, stars:6, isUR:true, image:"https://i.postimg.cc/3rjb2yXk/4c3cfe66-67a1-49c9-b4e6-67500d0ca177.jpg",
    skills:[
      {id:SKILL.VOID_BREATH,           name:"🌌 Void Breath",           desc:"ต้นเทิร์น: AOE 100% ATK ใส่ศัตรูทั้งหมด, แปลงดาเมจรวมเป็น MaxHP 30% / ATK 15%"},
      {id:SKILL.ABYSS_DEVOUR,          name:"🕳 Abyss Devour",          desc:"ศัตรูตาย: ดูดวิญญาณ บัฟพวกเราทุกคน ฮีล 10% MaxHP + ATK +50"},
      {id:SKILL.CATACLYSM, name:"☄️ Cataclysm Singularity", desc:"ตาย: AOE 200% ATK + ลด Max HP 20%"}
    ]
  },
];
