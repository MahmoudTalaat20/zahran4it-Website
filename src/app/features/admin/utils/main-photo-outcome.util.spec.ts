import { mainPhotoOutcome } from './main-photo-outcome.util';

describe('mainPhotoOutcome', () => {
  it('confirms deletion when fresh product details have no photo despite HTTP 404', () => {
    const result = mainPhotoOutcome({action:'delete', attempted:true, accepted:false, oldUrl:'/old.png', newUrl:'', status:404});
    expect(result.notice).toContain('تم حذف');
    expect(result.error).toBe('');
    expect(result.warning).toContain('HTTP 404');
  });
  it('confirms update when fresh product details return a different photo despite HTTP 500', () => {
    const result = mainPhotoOutcome({action:'update', attempted:true, accepted:false, oldUrl:'/old.png', newUrl:'/new.png', status:500});
    expect(result.notice).toContain('تم تحديث');
    expect(result.error).toBe('');
    expect(result.warning).toContain('HTTP 500');
  });
  it('does not claim success when a failed update returns the same URL', () => {
    const result = mainPhotoOutcome({action:'update', attempted:true, accepted:false, oldUrl:'/same.png', newUrl:'/same.png', status:500});
    expect(result.notice).toBe('');
    expect(result.warning).toContain('HTTP 500');
  });
  it('reports failure when the deleted photo still exists', () => {
    const result = mainPhotoOutcome({action:'delete', attempted:true, accepted:false, oldUrl:'/old.png', newUrl:'/old.png', status:404});
    expect(result.notice).toBe('');
    expect(result.error).toContain('HTTP 404');
  });
  it('never claims success when the mutation was not sent', () => {
    const result = mainPhotoOutcome({action:'update', attempted:false, accepted:false, oldUrl:'/old.png', newUrl:'/other.png', status:500});
    expect(result.notice).toBe('');
    expect(result.error).toContain('لم يتم إرسال');
  });
});
