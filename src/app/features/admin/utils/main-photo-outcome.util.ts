interface MainPhotoOutcomeInput {
  action: 'update' | 'delete';
  attempted: boolean;
  accepted: boolean;
  oldUrl: string;
  newUrl: string;
  status?: number;
}

export interface MainPhotoOutcome {
  notice: string;
  error: string;
  warning: string;
}

/** A failed mutation response is not proof that the requested write did not happen. */
export function mainPhotoOutcome(input: MainPhotoOutcomeInput): MainPhotoOutcome {
  const { action, attempted, accepted, oldUrl, newUrl, status } = input;
  const code = status ? 'HTTP ' + status : 'رد غير ناجح';
  const outcome: MainPhotoOutcome = { notice: '', error: '', warning: '' };
  if (!attempted) {
    outcome.error = 'لم يتم إرسال طلب تعديل الصورة الرئيسية أو حذفها بسبب تعذر التحقق من بيانات المنتج.';
    return outcome;
  }

  // Reconcile against the fresh, uncached product details before classifying the response.
  if (action === 'delete' && !newUrl) {
    outcome.notice = oldUrl ? 'تم حذف الصورة الرئيسية.' : 'لا توجد صورة رئيسية لهذا المنتج.';
    if (!accepted) outcome.warning = 'تم التأكد من عدم وجود الصورة الرئيسية، لكن الخادم أعاد ' + code + ' بعد طلب الحذف. لا داعي لإعادة الطلب.';
    return outcome;
  }
  if (action === 'update' && newUrl && newUrl !== oldUrl) {
    outcome.notice = 'تم تحديث الصورة الرئيسية.';
    if (!accepted) outcome.warning = 'تم التأكد من تغيير مسار الصورة، لكن الخادم أعاد ' + code + ' بعد طلب التحديث. لا داعي لإعادة الرفع.';
    return outcome;
  }
  if (action === 'update' && newUrl && newUrl === oldUrl) {
    outcome.warning = accepted
      ? 'استجاب الخادم للتحديث وأعاد نفس مسار الصورة. تم إعادة تحميل المعاينة؛ تحقق من ظهور الصورة الجديدة.'
      : 'أعاد الخادم ' + code + ' مع نفس مسار الصورة. تم تحديث المعاينة من الخادم؛ لو ظهرت الصورة الجديدة فلا تعِد رفعها.';
    return outcome;
  }
  if (action === 'delete') {
    outcome.error = accepted
      ? 'استجاب الخادم للحذف، لكن بيانات المنتج ما زالت تحتوي على الصورة الرئيسية.'
      : 'لم يتم تأكيد حذف الصورة الرئيسية (' + code + ')، وما زالت موجودة في بيانات المنتج.';
  } else {
    outcome.error = accepted
      ? 'استجاب الخادم للتحديث، لكن بيانات المنتج لا تحتوي على مسار للصورة الرئيسية.'
      : 'لم يتم تأكيد تحديث الصورة الرئيسية (' + code + ')؛ لم يرجع الخادم مسارًا للصورة.';
  }
  return outcome;
}
