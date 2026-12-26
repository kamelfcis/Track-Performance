import {countryName,positionName} from './player-data.mjs'
export const sections={
 identity:['Name & Player ID','الاسم ورقم اللاعب'],
 photo:['Player photo','صورة اللاعب'],
 personal:['Personal information','البيانات الشخصية'],
 contact:['WhatsApp, phone & email','واتساب والهاتف والبريد'],
 football:['Football information','البيانات الكروية'],
 fitness:['Height, weight & training age','الطول والوزن والعمر التدريبي'],
 results:['Tests, results & charts','الاختبارات والنتائج والرسوم'],
 goals:['Monthly Goals','الأهداف الشهرية'],
 weekly:['Weekly Training Log','سجل التدريب الأسبوعي'],
 notes:['Absence reasons & weekly notes','أسباب الغياب وملاحظات الأسبوع'],
 inbody:['InBody history & charts','سجل InBody والرسوم'],
 plan:['Nutrition Plan & plan files','النظام الغذائي ومرفقاته'],
 injuries:['Injury History','سجل الإصابات']
}
export const defaults=['identity','photo','football','results','goals','weekly']
const fields={
 personal:{dob:['Date of birth','تاريخ الميلاد'],gender:['Gender','النوع'],nationality:['Nationality','الجنسية'],state:['State','المحافظة'],city:['City','المدينة'],subscriptionStart:['Subscription start','بدء الاشتراك']},
 contact:{phone:['WhatsApp','واتساب'],secondPhone:['Second phone','هاتف ثانٍ'],email:['Email','البريد الإلكتروني']},
 football:{club:['Club / team','النادي / الفريق'],number:['Shirt number','رقم القميص'],position:['Primary position','المركز الأساسي'],secondaryPosition:['Secondary position','المركز الثانوي'],foot:['Preferred foot','القدم المفضلة'],level:['Player level','المستوى'],categories:['Age categories','الفئات العمرية'],previousClubs:['Previous clubs','الأندية السابقة']},
 fitness:{height:['Height (cm)','الطول (سم)'],weight:['Weight (kg)','الوزن (كجم)'],trainingAge:['Fitness training age (years)','العمر التدريبي بالسنوات']},
 injuries:{name:['Injury','الإصابة'],location:['Location','المكان'],date:['Injury date','تاريخ الإصابة'],time:['Time','الوقت'],mechanism:['Mechanism','كيفية الإصابة'],returnDate:['Return to play','العودة للعب'],pain:['Current pain','ألم حالي']}
}
export function profileBlocks(a,enabled){
 const blocks=[]
 for(const [key,labels] of Object.entries(fields)){
 if(!enabled.includes(key))continue
 const records=key==='injuries'?a.health?.injuries||[]:[{...a.bio,club:a.club}]
 for(const data of records){
 const values=Object.fromEntries(Object.keys(labels).filter(k=>data[k]?.length).map(k=>[k,data[k]]))
 if(Object.keys(values).length)blocks.push({key,values})
 }
 }
 return blocks
}
export function displayBlock(block,t){
 const lang=t('en','ar')
 return Object.entries(block.values).map(([k,v])=>{
 const text=k==='nationality'?countryName(v,lang):['position','secondaryPosition'].includes(k)?positionName(v,lang):k==='pain'?(v==='yes'?t('Yes','نعم'):t('No','لا')):Array.isArray(v)?v.join(' · '):v
 return [t(...fields[block.key][k]),text]
 })
}
