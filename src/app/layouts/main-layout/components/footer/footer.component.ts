import { HomeContentService } from '../../../../features/home/services/home-content.service';
import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { groupWorkingHours, WorkingHoursService } from '../../../../features/contact/services/working-hours.service';
import { WorkingHour, WorkingHourGroup } from '../../../../features/contact/models/working-hour.model';


@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.css',
})
export class FooterComponent implements OnInit {
  readonly content = inject(HomeContentService);
  private readonly workingHoursService = inject(WorkingHoursService);

  readonly isAr = true; // flip when i18n is wired

  hoursLoading = signal(true);
  hoursError   = signal(false);
  hoursGroups  = signal<WorkingHourGroup[]>([]);

  ngOnInit(): void {
    this.workingHoursService.getWorkingHours().subscribe({
      next: (items: WorkingHour[]) => {
        this.hoursGroups.set(groupWorkingHours(items, this.isAr));
        this.hoursLoading.set(false);
      },
      error: () => {
        this.hoursError.set(true);
        this.hoursLoading.set(false);
      },
    });
  }
}
