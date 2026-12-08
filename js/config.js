// ตั้งค่าการเชื่อมต่อ Supabase
// ถ้าเว้นว่างไว้ แอปจะทำงานแบบ "โหมดทดลอง" เก็บข้อมูลในเครื่องของแต่ละคนเท่านั้น
// วิธีหาค่าทั้งสอง: Supabase > Project Settings > API (ดู README.md)
// anon key เป็นคีย์สาธารณะ ใส่ในเว็บได้ ความปลอดภัยของข้อมูลมาจากรหัสทริปในลิงก์ + RLS ใน schema.sql
window.TRIP_CONFIG = {
  SUPABASE_URL: "https://xbpimhbxpfdlkehwlnqe.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_rin-UNdPPKw1HwWKLE_Umw_i_-DMrAW",
};
