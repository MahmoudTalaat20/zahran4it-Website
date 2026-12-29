import { Component, OnInit, inject, signal, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ProgramService } from '../../services/program.service';
import {
  Program,
  ProgramPhoto,
  ProgramFeature,
  ProgramActivity,
} from '../../models/program.model';
import { SafeHtmlPipe } from '../../../../shared/pipes/safe-html.pipe';

@Component({
  selector: 'app-program-details',
  standalone: true,
  imports: [CommonModule, RouterLink, SafeHtmlPipe],
  templateUrl: './program-details.component.html',
  styleUrls: ['./program-details.component.css'],
})
export class ProgramDetailsComponent implements OnInit {
  private route = inject(ActivatedRoute);
  programService = inject(ProgramService);

  @Input() id?: string;

  program = signal<Program | null>(null);
  features = signal<ProgramFeature[]>([]);
  activities = signal<ProgramActivity[]>([]);
  photos = signal<ProgramPhoto[]>([]);

  isLoading = signal<boolean>(true);
  hasError = signal<boolean>(false);
  errorMessage = signal<string>('حدث خطأ في تحميل تفاصيل البرنامج');

  selectedPhoto = signal<string | null>(null);

  private currentProgramId: number = 0;

  ngOnInit(): void {
    const rawId = this.id || this.route.snapshot.paramMap.get('id');
    this.currentProgramId = Number(rawId);
    this.loadProgramData(this.currentProgramId);
  }

  loadProgramData(id: number): void {
    if (!id || isNaN(id)) {
      this.hasError.set(true);
      this.errorMessage.set('معرف البرنامج غير صحيح');
      this.isLoading.set(false);
      return;
    }

    this.currentProgramId = id;
    this.isLoading.set(true);
    this.hasError.set(false);
    this.program.set(null);
    this.features.set([]);
    this.activities.set([]);
    this.photos.set([]);

    // تحميل تفاصيل البرنامج والمميزات والأنشطة والصور بالتوازي
    forkJoin({
      program: this.programService.getProgram(id),
      features: this.programService.getFeatures(id),
      activities: this.programService.getActivities(id),
      photos: this.programService.getPhotos(id),
    }).subscribe({
      next: (res) => {
        if (!res.program) {
          this.hasError.set(true);
          this.errorMessage.set('البرنامج المطلوب غير موجود');
        } else {
          this.program.set(res.program);
          this.features.set(res.features || []);
          this.activities.set(res.activities || []);
          this.photos.set(res.photos || []);
        }
        this.isLoading.set(false);
      },
      error: (err) => {
        console.error('Error loading program data:', err);
        this.hasError.set(true);
        this.errorMessage.set('حدث خطأ أثناء تحميل بيانات البرنامج، يرجى المحاولة لاحقاً');
        this.isLoading.set(false);
      },
    });
  }

  retry(): void {
    this.loadProgramData(this.currentProgramId);
  }

  openPhotoModal(photoUrl: string): void {
    this.selectedPhoto.set(photoUrl);
  }

  closePhotoModal(): void {
    this.selectedPhoto.set(null);
  }
}
