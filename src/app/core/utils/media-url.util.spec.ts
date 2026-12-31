import { resolveUploadedFileUrl, UPLOADED_FILES_BASE } from './media-url.util';

describe('uploaded file URLs', () => {
  it('resolves uploaded media without repeating its folder', () => {
    expect(resolveUploadedFileUrl('/Brands/logo.png')).toBe(UPLOADED_FILES_BASE + 'Brands/logo.png');
    expect(resolveUploadedFileUrl('/uploadedFiles/Brands/logo.png')).toBe(UPLOADED_FILES_BASE + 'Brands/logo.png');
    expect(resolveUploadedFileUrl('https://example.com/photo.png')).toBe('https://example.com/photo.png');
    expect(resolveUploadedFileUrl('/assets/images/product-placeholder.svg')).toBe('/assets/images/product-placeholder.svg');
  });
  it('rejects placeholder and traversal paths', () => {
    expect(resolveUploadedFileUrl(null)).toBe('');
    expect(resolveUploadedFileUrl('string')).toBe('');
    expect(resolveUploadedFileUrl('../secret.png')).toBe('');
  });
});
