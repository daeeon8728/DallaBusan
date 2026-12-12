import type {Locale} from '@trip-fit/domain';
const COPY={
 en:{operator:'Operator',registration:'Business registration no.',address:'Address',phone:'Phone',email:'Email'},
 ko:{operator:'운영자',registration:'사업자등록번호',address:'주소',phone:'전화',email:'이메일'},
 ja:{operator:'運営者',registration:'事業者登録番号',address:'住所',phone:'電話',email:'メール'},
 'zh-CN':{operator:'运营方',registration:'营业执照号',address:'地址',phone:'电话',email:'邮箱'},
 'zh-TW':{operator:'營運者',registration:'營業登記號碼',address:'地址',phone:'電話',email:'電子郵件'},
} satisfies Record<Locale,{operator:string;registration:string;address:string;phone:string;email:string}>;
export function getFooterBusinessCopy(locale:Locale){return COPY[locale];}
