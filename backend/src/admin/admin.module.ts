import { Module } from '@nestjs/common';
import { AdminCatalogService } from './admin-catalog.service';
import { AdminController } from './admin.controller';
import { AdminDashboardService } from './admin-dashboard.service';
import { AdminOperationsService } from './admin-operations.service';

@Module({
  controllers: [AdminController],
  providers: [
    AdminDashboardService,
    AdminCatalogService,
    AdminOperationsService,
  ],
})
export class AdminModule {}
