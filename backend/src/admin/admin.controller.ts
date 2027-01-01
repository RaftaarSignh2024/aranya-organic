import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard, Roles, RolesGuard } from '../common/auth.guard';
import { AdminCatalogService } from './admin-catalog.service';
import { AdminDashboardService } from './admin-dashboard.service';
import { AdminOperationsService } from './admin-operations.service';
import { ResponseMessage } from '../common/response.interceptor';

@ApiTags('Admin ERP')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN', 'MANAGER', 'STAFF')
@Controller('admin')
export class AdminController {
  constructor(
    private dashboard: AdminDashboardService,
    private catalog: AdminCatalogService,
    private ops: AdminOperationsService,
  ) {}

  @Get('dashboard')
  @ResponseMessage('Admin dashboard metrics loaded.')
  getDashboard(
    @Query('period') period?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.dashboard.getDashboard(period, from, to);
  }

  @Get('sales')
  getSales(
    @Query('granularity') granularity?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.dashboard.getSalesReport(granularity, from, to);
  }

  @Get('products')
  listProducts(@Query('q') q?: string, @Query('status') status?: string) {
    return this.catalog.listProducts(q, status);
  }

  @Post('products')
  @ResponseMessage('Product saved successfully.')
  createProduct(
    @Body() body: Record<string, unknown>,
    @Req() req: { user: { userId: string } },
  ) {
    return this.catalog.createProduct(body, req.user.userId);
  }

  @Get('products/:id')
  @ResponseMessage('Product details fetched successfully.')
  getProduct(@Param('id') id: string) {
    return this.catalog.getProductById(id);
  }

  @Patch('products/:id')
  updateProduct(
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
    @Req() req: { user: { userId: string } },
  ) {
    return this.catalog.updateProduct(id, body, req.user.userId);
  }

  @Delete('products/:id')
  archiveProduct(
    @Param('id') id: string,
    @Req() req: { user: { userId: string } },
  ) {
    return this.catalog.archiveProduct(id, req.user.userId);
  }

  @Post('products/bulk')
  bulkProducts(
    @Body()
    body: {
      action: 'BULK_PRICE_UPDATE' | 'BULK_STOCK_UPDATE' | 'BULK_CSV_IMPORT';
      updates?: {
        sku: string;
        mrp?: number;
        sellingPrice?: number;
        stock?: number;
      }[];
      rows?: {
        name: string;
        categorySlug?: string;
        sku: string;
        variantName?: string;
        mrp?: number;
        sellingPrice?: number;
        stock?: number;
        gstRate?: number;
      }[];
    },
    @Req() req: { user: { userId: string } },
  ) {
    return this.catalog.bulkAction(body, req.user.userId);
  }

  @Get('categories')
  listCategories() {
    return this.catalog.listCategoriesAndBrands();
  }

  @Post('categories')
  createCategory(@Body() body: { name: string; description?: string }) {
    return this.catalog.createCategory(body);
  }

  @Post('brands')
  createBrand(@Body() body: { name: string; description?: string }) {
    return this.catalog.createBrand(body);
  }

  @Get('inventory')
  getInventory() {
    return this.ops.getInventoryOverview();
  }

  @Post('inventory/movements')
  recordMovement(
    @Body()
    body: {
      sku: string;
      type: string;
      quantity: number;
      unitCost?: number;
      batchNumber?: string;
      expiresAt?: string;
      reason?: string;
      authorizeNegative?: boolean;
    },
    @Req() req: { user: { userId: string } },
  ) {
    return this.ops.recordMovement(body, req.user.userId);
  }

  @Get('orders')
  listOrders(
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('paymentStatus') paymentStatus?: string,
  ) {
    return this.ops.listOrders(q, status, paymentStatus);
  }

  @Patch('orders/:id')
  @ResponseMessage('Order updated successfully.')
  updateOrder(
    @Param('id') id: string,
    @Body()
    body: {
      status?: string;
      paymentStatus?: string;
      trackingNumber?: string;
      courierName?: string;
      internalNotes?: string;
      refundAmount?: number;
      notifyCustomer?: boolean;
      note?: string;
    },
    @Req() req: { user: { userId: string } },
  ) {
    return this.ops.updateOrder(id, body, req.user.userId);
  }

  @Get('suppliers')
  listSuppliers() {
    return this.ops.listSuppliersAndPOs();
  }

  @Post('suppliers')
  createSupplier(@Body() body: Record<string, unknown>) {
    return this.ops.createSupplier(body);
  }

  @Post('purchase-orders')
  createPO(
    @Body()
    body: {
      supplierId: string;
      notes?: string;
      items: {
        sku: string;
        quantityOrdered: number;
        unitCost: number;
        gstRate?: number;
      }[];
    },
    @Req() req: { user: { userId: string } },
  ) {
    return this.ops.createPO(body, req.user.userId);
  }

  @Patch('purchase-orders/:id/receive')
  receivePO(
    @Param('id') id: string,
    @Req() req: { user: { userId: string } },
  ) {
    return this.ops.receivePO(id, req.user.userId);
  }

  @Get('customers')
  listCustomers() {
    return this.ops.listCustomers();
  }

  @Get('customers/:id')
  @ResponseMessage('Customer details loaded.')
  getCustomerDetail(@Param('id') id: string) {
    return this.ops.getCustomerDetail(id);
  }

  @Patch('customers/:id')
  @ResponseMessage('Customer account updated.')
  updateCustomer(
    @Param('id') id: string,
    @Body() body: { segment?: string; notes?: string; isActive?: boolean },
    @Req() req: { user?: { userId?: string } },
  ) {
    return this.ops.updateCustomer(id, body, req.user?.userId);
  }

  @Get('return-policy')
  @ResponseMessage('Return policy loaded.')
  getReturnPolicy() {
    return this.ops.getReturnPolicy();
  }

  @Post('return-policy')
  @ResponseMessage('Return policy saved successfully.')
  saveReturnPolicy(@Body() body: { policy: unknown }) {
    return this.ops.saveReturnPolicy(body.policy);
  }

  @Get('sections')
  @ResponseMessage('Homepage sections loaded.')
  getSections() {
    return this.ops.getHomepageSections();
  }

  @Post('sections')
  @ResponseMessage('Homepage sections saved successfully.')
  saveSections(@Body() body: { sections: unknown[] }) {
    return this.ops.saveHomepageSections(body.sections || []);
  }

  @Get('storefront-content')
  @ResponseMessage('Storefront testimonials & guides loaded.')
  getStorefrontContent() {
    return this.ops.getStorefrontContent();
  }

  @Post('storefront-content')
  @ResponseMessage('Testimonials & guides saved successfully.')
  saveStorefrontContent(
    @Body() body: { testimonials?: unknown[]; guides?: unknown[] },
    @Req() req: { user?: { userId?: string } },
  ) {
    return this.ops.saveStorefrontContent(body, req.user?.userId);
  }

  @Get('marketing')
  getMarketing() {
    return this.ops.getMarketingData();
  }

  @Post('coupons')
  createCoupon(@Body() body: Record<string, unknown>) {
    return this.ops.createCoupon(body);
  }

  @Delete('coupons/:id')
  @ResponseMessage('Coupon deleted.')
  deleteCoupon(@Param('id') id: string) {
    return this.ops.deleteCoupon(id);
  }

  @Post('pincodes')
  @ResponseMessage('Serviceable PIN code saved.')
  createPincode(
    @Body()
    body: {
      pincode: string;
      city: string;
      state: string;
      deliveryDays?: number;
      shippingCharge?: number;
    },
  ) {
    return this.ops.createPincode(body);
  }

  @Delete('pincodes/:id')
  @ResponseMessage('PIN code removed.')
  deletePincode(@Param('id') id: string) {
    return this.ops.deletePincode(id);
  }

  @Get('returns')
  @ResponseMessage('Return requests loaded.')
  getReturnRequests(@Query('status') status?: string) {
    return this.ops.getReturnRequests(status);
  }

  @Patch('returns/:id')
  @ResponseMessage('Return request updated.')
  updateReturnRequest(
    @Param('id') id: string,
    @Body() body: { status: string; refundAmount?: number; adminNotes?: string },
    @Req() req: { user?: { userId?: string } },
  ) {
    return this.ops.updateReturnRequest(id, body, req.user?.userId);
  }

  @Get('audit-logs')
  @ResponseMessage('Audit logs loaded.')
  getAuditLogs(
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('q') q?: string,
  ) {
    return this.ops.getAuditLogs(action, entityType, q);
  }

  @Post('ai')
  askAi(@Body() body: { prompt: string }) {
    return this.ops.askAi(body.prompt);
  }

  @Get('gst')
  @ResponseMessage('Tax & GST report loaded.')
  getGstReport(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('slab') slab?: string,
    @Query('state') state?: string,
  ) {
    return this.ops.getGstReport(from, to, slab, state);
  }

  @Post('gst/config')
  @ResponseMessage('GST configuration saved successfully.')
  saveGstConfig(
    @Body() body: Record<string, unknown>,
    @Req() req: { user?: { userId?: string } },
  ) {
    return this.ops.saveGstConfig(body, req.user?.userId);
  }

  @Patch('gst/products/:id')
  @ResponseMessage('Product HSN & GST rate updated.')
  updateProductGst(
    @Param('id') id: string,
    @Body() body: { gstRate?: number; hsnCode?: string },
    @Req() req: { user?: { userId?: string } },
  ) {
    return this.ops.updateProductGst(id, body, req.user?.userId);
  }

  @Get('settings')
  @ResponseMessage('Store settings loaded.')
  getStoreSettings() {
    return this.ops.getStoreSettings();
  }

  @Post('settings')
  @ResponseMessage('Store settings saved successfully.')
  saveStoreSettings(
    @Body() body: { settings?: Record<string, unknown> } & Record<string, unknown>,
    @Req() req: { user?: { userId?: string } },
  ) {
    const payload =
      body.settings && typeof body.settings === 'object' ? body.settings : body;
    return this.ops.saveStoreSettings(payload, req.user?.userId);
  }
}
