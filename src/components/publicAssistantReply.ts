/** Public replies deliberately avoid unverified security or production-capability claims
 * in the legacy knowledge base. The backend still supplies matching reference links. */
export function publicAssistantReply(text: string, isAr: boolean): string {
  if (text.includes('[KB-08]')) return isAr
    ? 'لطلب وصول المؤسسة، افتح صفحة تواصل معنا واختر نوع عملك. يمكن للمترجمين أيضاً بدء إنشاء مساحة عمل من الصفحة الرئيسية.'
    : 'To request organization access, open the Contact page and choose your role. Interpreters can also start creating a workspace from the home page.';
  if (text.includes('[KB-07]')) return isAr
    ? 'يوجد فحص الجهاز في مساحة العمل. قد تحتاج إلى تسجيل الدخول والسماح للمتصفح باستخدام الميكروفون عند طلب ذلك.'
    : 'Device check is in the workspace. You may need to sign in and allow microphone access when your browser asks.';
  if (text.includes('[KB-01]')) return isAr
    ? 'يساعد VoxRelay على التحضير لعمل الترجمة والتنسيق حول الجلسات. بعض مساحات العمل معروضة حالياً كنسخ تجريبية.'
    : 'VoxRelay is designed to help with interpreting preparation and coordination around sessions. Some workspace screens are currently previews.';
  if (text.includes('[KB-03]')) return isAr
    ? 'يمكنك العثور على أدوات المصطلحات في مساحة العمل. قد تحتاج إلى تسجيل الدخول للوصول إليها.'
    : 'Terminology tools are in the workspace. You may need to sign in to reach them.';
  return isAr
    ? 'أنا مصمم لمساعدة VoxRelay في التحضير للجلسات، لذا هذا خارج نطاقي 😊 — لكن يمكنني مساعدتك بسرعة في تسجيل الدخول والوصول، وفحص الجهاز، والمهام، والمصطلحات، والملاحظات. أخبرني بما تعمل عليه، أو تواصل معنا عبر [الدعم](/contact).'
    : 'I’m built for VoxRelay session prep, so that one’s outside my lane 😊 — but I can help fast with sign-in and access, device checks, assignments, terminology, or notes. Tell me what you’re working on, or reach us anytime via [Contact support](/contact).';
}
