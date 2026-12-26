export const metrics=[
 ['weight','Weight','الوزن','kg'],['height','Height','الطول','cm'],
 ['bmi','Body Mass Index (BMI)','مؤشر كتلة الجسم','kg/m²'],
 ['smm','Skeletal Muscle Mass (SMM)','كتلة العضلات الهيكلية','kg'],
 ['pbf','Body Fat Percentage (PBF)','نسبة الدهون','%'],
 ['bfm','Body Fat Mass (BFM)','كتلة الدهون','kg'],
 ['ffm','Fat-Free Mass (FFM)','الكتلة الخالية من الدهون','kg']
]
export const medicalNutrition=[
 ['conditions','Medical Conditions','الحالات المرضية'],
 ['injuries','Previous Injuries','الإصابات السابقة'],
 ['allergies','Food Allergies','الحساسية الغذائية'],
 ['intolerance','Food Intolerance','عدم تحمّل الأطعمة'],
 ['digestive','Digestive Problems','مشاكل الجهاز الهضمي'],
 ['history','Medical History','التاريخ الطبي']
]
export const nutritionText=[...medicalNutrition,['observations','Observations','الملاحظات'],['supplements','Current Supplements','المكملات الحالية'],['medications','Current Medications','الأدوية الحالية'],['preferences','Food Preferences','التفضيلات الغذائية'],['goals','Nutritional Goals','الأهداف الغذائية'],['plan','Nutrition Plan','النظام الغذائي']]
export function calculateBMI(data){
 const kg=Number(data.weight),cm=Number(data.height)
 return kg>0&&cm>0?(kg/(cm/100)**2).toFixed(1):''
}
