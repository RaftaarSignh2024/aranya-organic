import { Global, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { User, UserSchema } from './user.schema';
import {
  Brand,
  BrandSchema,
  Category,
  CategorySchema,
  Product,
  ProductSchema,
} from './catalog.schema';
import {
  InventoryBatch,
  InventoryBatchSchema,
  InventoryMovement,
  InventoryMovementSchema,
} from './inventory.schema';
import {
  Order,
  OrderSchema,
  ReturnRequest,
  ReturnRequestSchema,
} from './order.schema';
import {
  PurchaseOrder,
  PurchaseOrderSchema,
  Supplier,
  SupplierSchema,
} from './supplier.schema';
import {
  AdminActivityLog,
  AdminActivityLogSchema,
  BlogPost,
  BlogPostSchema,
  Coupon,
  CouponSchema,
  NewsletterSubscriber,
  NewsletterSubscriberSchema,
  Review,
  ReviewSchema,
  ServiceablePincode,
  ServiceablePincodeSchema,
  StoreSetting,
  StoreSettingSchema,
} from './marketing.schema';

const models = [
  { name: User.name, schema: UserSchema },
  { name: Category.name, schema: CategorySchema },
  { name: Brand.name, schema: BrandSchema },
  { name: Product.name, schema: ProductSchema },
  { name: InventoryBatch.name, schema: InventoryBatchSchema },
  { name: InventoryMovement.name, schema: InventoryMovementSchema },
  { name: Order.name, schema: OrderSchema },
  { name: ReturnRequest.name, schema: ReturnRequestSchema },
  { name: Supplier.name, schema: SupplierSchema },
  { name: PurchaseOrder.name, schema: PurchaseOrderSchema },
  { name: Coupon.name, schema: CouponSchema },
  { name: ServiceablePincode.name, schema: ServiceablePincodeSchema },
  { name: BlogPost.name, schema: BlogPostSchema },
  { name: NewsletterSubscriber.name, schema: NewsletterSubscriberSchema },
  { name: Review.name, schema: ReviewSchema },
  { name: AdminActivityLog.name, schema: AdminActivityLogSchema },
  { name: StoreSetting.name, schema: StoreSettingSchema },
];

@Global()
@Module({
  imports: [MongooseModule.forFeature(models)],
  exports: [MongooseModule],
})
export class SchemasModule {}
