import type { RegionCode } from "@/lib/markets";

/** 各国地址表单差异：州/省选项、邮编格式、手机号格式、是否需要身份证清关 */
export type AddressSchema = {
  stateLabelKey: "checkout.state";
  states: string[];
  postalPattern: string;
  postalPlaceholder: string;
  phonePrefix: string;
  phonePattern: string;
  phonePlaceholder: string;
  /** 印尼清关常需 NIK；其余市场不需要 */
  requiresTaxId: boolean;
  taxIdPattern?: string;
};

const MY_STATES = [
  "Johor", "Kedah", "Kelantan", "Melaka", "Negeri Sembilan", "Pahang", "Perak", "Perlis",
  "Pulau Pinang", "Sabah", "Sarawak", "Selangor", "Terengganu",
  "W.P. Kuala Lumpur", "W.P. Labuan", "W.P. Putrajaya",
];

const TH_PROVINCES = [
  "กรุงเทพมหานคร", "กระบี่", "กาญจนบุรี", "กาฬสินธุ์", "กำแพงเพชร", "ขอนแก่น", "จันทบุรี", "ฉะเชิงเทรา",
  "ชลบุรี", "ชัยนาท", "ชัยภูมิ", "ชุมพร", "เชียงราย", "เชียงใหม่", "ตรัง", "ตราด", "ตาก", "นครนายก",
  "นครปฐม", "นครพนม", "นครราชสีมา", "นครศรีธรรมราช", "นครสวรรค์", "นนทบุรี", "นราธิวาส", "น่าน",
  "บึงกาฬ", "บุรีรัมย์", "ปทุมธานี", "ประจวบคีรีขันธ์", "ปราจีนบุรี", "ปัตตานี", "พระนครศรีอยุธยา",
  "พะเยา", "พังงา", "พัทลุง", "พิจิตร", "พิษณุโลก", "เพชรบุรี", "เพชรบูรณ์", "แพร่", "ภูเก็ต",
  "มหาสารคาม", "มุกดาหาร", "แม่ฮ่องสอน", "ยโสธร", "ยะลา", "ร้อยเอ็ด", "ระนอง", "ระยอง", "ราชบุรี",
  "ลพบุรี", "ลำปาง", "ลำพูน", "เลย", "ศรีสะเกษ", "สกลนคร", "สงขลา", "สตูล", "สมุทรปราการ",
  "สมุทรสงคราม", "สมุทรสาคร", "สระแก้ว", "สระบุรี", "สิงห์บุรี", "สุโขทัย", "สุพรรณบุรี",
  "สุราษฎร์ธานี", "สุรินทร์", "หนองคาย", "หนองบัวลำภู", "อ่างทอง", "อำนาจเจริญ", "อุดรธานี",
  "อุตรดิตถ์", "อุทัยธานี", "อุบลราชธานี",
];

const ID_PROVINCES = [
  "Aceh", "Bali", "Banten", "Bengkulu", "DI Yogyakarta", "DKI Jakarta", "Gorontalo", "Jambi",
  "Jawa Barat", "Jawa Tengah", "Jawa Timur", "Kalimantan Barat", "Kalimantan Selatan",
  "Kalimantan Tengah", "Kalimantan Timur", "Kalimantan Utara", "Kepulauan Bangka Belitung",
  "Kepulauan Riau", "Lampung", "Maluku", "Maluku Utara", "Nusa Tenggara Barat",
  "Nusa Tenggara Timur", "Papua", "Papua Barat", "Papua Barat Daya", "Papua Pegunungan",
  "Papua Selatan", "Papua Tengah", "Riau", "Sulawesi Barat", "Sulawesi Selatan",
  "Sulawesi Tengah", "Sulawesi Tenggara", "Sulawesi Utara", "Sumatera Barat",
  "Sumatera Selatan", "Sumatera Utara",
];

export const ADDRESS_SCHEMAS: Record<RegionCode, AddressSchema> = {
  SG: {
    stateLabelKey: "checkout.state",
    states: [],
    postalPattern: "^\\d{6}$",
    postalPlaceholder: "560123",
    phonePrefix: "+65",
    phonePattern: "^[89]\\d{7}$",
    phonePlaceholder: "8123 4567",
    requiresTaxId: false,
  },
  MY: {
    stateLabelKey: "checkout.state",
    states: MY_STATES,
    postalPattern: "^\\d{5}$",
    postalPlaceholder: "47301",
    phonePrefix: "+60",
    phonePattern: "^1\\d{8,9}$",
    phonePlaceholder: "12-345 6789",
    requiresTaxId: false,
  },
  TH: {
    stateLabelKey: "checkout.state",
    states: TH_PROVINCES,
    postalPattern: "^\\d{5}$",
    postalPlaceholder: "10310",
    phonePrefix: "+66",
    phonePattern: "^[689]\\d{8}$",
    phonePlaceholder: "81 234 5678",
    requiresTaxId: false,
  },
  ID: {
    stateLabelKey: "checkout.state",
    states: ID_PROVINCES,
    postalPattern: "^\\d{5}$",
    postalPlaceholder: "12120",
    phonePrefix: "+62",
    phonePattern: "^8\\d{8,11}$",
    phonePlaceholder: "812 3456 7890",
    requiresTaxId: true,
    taxIdPattern: "^\\d{16}$",
  },
};

/** 把用户输入的手机号规整成 E.164（去掉前导 0 与分隔符） */
export function normalizePhone(input: string, region: RegionCode): string {
  const schema = ADDRESS_SCHEMAS[region];
  const digits = input.replace(/[^\d]/g, "").replace(/^0+/, "");
  const prefixDigits = schema.phonePrefix.replace("+", "");
  const withoutPrefix = digits.startsWith(prefixDigits) ? digits.slice(prefixDigits.length) : digits;
  return `${schema.phonePrefix}${withoutPrefix}`;
}

export function isValidPhone(input: string, region: RegionCode): boolean {
  const schema = ADDRESS_SCHEMAS[region];
  const digits = input.replace(/[^\d]/g, "").replace(/^0+/, "");
  const prefixDigits = schema.phonePrefix.replace("+", "");
  const local = digits.startsWith(prefixDigits) ? digits.slice(prefixDigits.length) : digits;
  return new RegExp(schema.phonePattern).test(local);
}

export function isValidEmail(input: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(input.trim());
}
