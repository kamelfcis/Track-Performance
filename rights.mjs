export const permissions={
 add:['Add players','إضافة لاعبين'],edit:['Edit players','تعديل اللاعبين'],photo:['Change photo','تعديل الصورة'],
 results:['Log results','تسجيل النتائج'],group:['Group entry','التسجيل الجماعي'],goals:['Monthly goals','الأهداف الشهرية'],weekly:['Weekly log','الحصص الأسبوعية'],
 medical:['Medical history','عرض التاريخ الطبي'],injuries:['Manage injuries','إدارة الإصابات'],nutrition:['View nutrition','عرض التغذية'],manage:['Manage nutrition','إدارة التغذية'],body:['Record InBody','تسجيل InBody'],pdf:['Generate PDF','إصدار التقارير'],share:['Share profile','مشاركة الملف']}
export const roles={performance:['Performance Coach','مدرب أداء'],nutritionist:['Nutritionist','أخصائي تغذية'],physio:['Physiotherapist','أخصائي علاج طبيعي'],custom:['Custom','مخصص']}
export function preset(role){
 const list={performance:['add','edit','photo','results','group','goals','weekly','pdf','share'],nutritionist:['nutrition','manage','body'],physio:['medical','injuries']}[role]||[]
 return Object.fromEntries(Object.keys(permissions).map(k=>[k,list.includes(k)]))
}
export function rights(u,a={},override={}){
 if(u.admin)return Object.fromEntries(Object.keys(permissions).map(k=>[k,true]))
 const med=!!a.medical
 const p={add:!!u.can_add,edit:!!u.can_edit,photo:!!u.can_edit,results:true,group:true,goals:true,weekly:true,medical:med,injuries:med&&!!u.can_injuries,nutrition:med,manage:med,body:med,pdf:true,share:true,...u.rights,...override}
 p.manage=p.manage&&p.nutrition;p.body=p.body&&p.nutrition
 p.performance=p.results||p.group||p.weekly||p.goals
 return p
}
