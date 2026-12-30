import { Component, ElementRef, input, output, signal, viewChild } from '@angular/core';

@Component({
  selector: 'app-image-upload-dropzone',
  standalone: true,
  template: `
    <div
      class="dropzone"
      [class.dragging]="isDragging()"
      [class.disabled]="disabled()"
      [class.has-preview]="!!previewSrc() && !previewFailed()"
      role="button"
      [attr.tabindex]="disabled() ? -1 : 0"
      [attr.aria-label]="ariaLabel() || label()"
      [attr.aria-disabled]="disabled()"
      (click)="openPicker()"
      (keydown.enter)="openPicker()"
      (keydown.space)="$event.preventDefault(); openPicker()"
      (dragover)="onDragOver($event)"
      (dragleave)="onDragLeave($event)"
      (drop)="onDrop($event)"
    >
      <input
        #fileInput
        type="file"
        class="sr-only"
        [accept]="accept()"
        [disabled]="disabled()"
        (change)="onFileChange($event)"
      />

      @if (previewSrc() && !previewFailed()) {
        <img
          [src]="previewSrc()"
          [alt]="label()"
          class="preview-img"
          (error)="previewFailed.set(true)"
        />
        <div class="preview-overlay">
          <span class="icon-circle small" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 16V7m0 0-3 3m3-3 3 3" />
              <path d="M20 16.5A4.5 4.5 0 0 0 17.5 8h-.7A6 6 0 1 0 5 13.5" />
            </svg>
          </span>
          <strong class="title">{{ label() }}</strong>
          <span class="subtitle">{{ hint() }}</span>
        </div>
      } @else {
        <span class="icon-circle" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 16V7m0 0-3 3m3-3 3 3" />
            <path d="M20 16.5A4.5 4.5 0 0 0 17.5 8h-.7A6 6 0 1 0 5 13.5" />
          </svg>
        </span>
        <strong class="title">{{ label() }}</strong>
        <span class="subtitle">{{ hint() }}</span>
      }
    </div>
  `,
  styles: `
    .dropzone {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10px;
      min-height: 220px;
      padding: 28px 20px;
      border: 2px dashed #cbd5e1;
      border-radius: 22px;
      background: var(--color-canvas, #f8fafc);
      text-align: center;
      cursor: pointer;
      overflow: hidden;
      transition: border-color 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;
    }

    .dropzone:hover:not(.disabled),
    .dropzone:focus-visible:not(.disabled),
    .dropzone.dragging:not(.disabled) {
      border-color: var(--color-primary, #287cd8);
      background: #f0f7ff;
      box-shadow: 0 0 0 4px rgba(40, 124, 216, 0.1);
      outline: none;
    }

    .dropzone.disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .icon-circle {
      width: 64px;
      height: 64px;
      border-radius: 50%;
      background: #ffffff;
      color: var(--color-primary, #287cd8);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 6px 18px rgba(15, 23, 42, 0.08);
      transition: transform 0.2s ease;
    }

    .icon-circle.small {
      width: 48px;
      height: 48px;
    }

    .dropzone:hover:not(.disabled) .icon-circle {
      transform: translateY(-2px);
    }

    .icon-circle svg {
      width: 28px;
      height: 28px;
    }

    .title {
      font-size: 16px;
      font-weight: 800;
      color: var(--color-navy, #0b1524);
      line-height: 1.4;
    }

    .subtitle {
      font-size: 14px;
      font-weight: 500;
      color: #475569;
      line-height: 1.6;
    }

    .preview-img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: contain;
      padding: 12px;
      background: #ffffff;
    }

    .preview-overlay {
      position: relative;
      z-index: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 14px 18px;
      border-radius: 16px;
      background: rgba(255, 255, 255, 0.9);
      backdrop-filter: blur(4px);
      opacity: 0;
      transition: opacity 0.2s ease;
    }

    .dropzone.has-preview:hover:not(.disabled) .preview-overlay,
    .dropzone.has-preview:focus-visible:not(.disabled) .preview-overlay,
    .dropzone.has-preview.dragging:not(.disabled) .preview-overlay {
      opacity: 1;
    }

    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border: 0;
    }
  `,
})
export class ImageUploadDropzoneComponent {
  readonly label = input('إضافة صورة');
  readonly hint = input('اسحب الصورة إلى هنا أو تصفح ملفاتك');
  readonly accept = input('image/jpeg,image/png,image/webp');
  readonly previewSrc = input<string | null>(null);
  readonly disabled = input(false);
  readonly ariaLabel = input('');

  readonly fileSelected = output<File>();

  readonly isDragging = signal(false);
  readonly previewFailed = signal(false);
  private readonly fileInput = viewChild<ElementRef<HTMLInputElement>>('fileInput');

  openPicker(): void {
    if (this.disabled()) return;
    this.fileInput()?.nativeElement.click();
  }

  clearInput(): void {
    const input = this.fileInput()?.nativeElement;
    if (input) input.value = '';
  }

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (file) {
      this.previewFailed.set(false);
      this.fileSelected.emit(file);
    }
    input.value = '';
  }

  onDragOver(event: DragEvent): void {
    if (this.disabled()) return;
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(true);
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
  }

  onDrop(event: DragEvent): void {
    if (this.disabled()) return;
    event.preventDefault();
    event.stopPropagation();
    this.isDragging.set(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      this.previewFailed.set(false);
      this.fileSelected.emit(file);
    }
  }
}
