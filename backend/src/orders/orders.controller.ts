import {
  Body,
  Controller,
  Get,
  Header,
  NotFoundException,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Model } from 'mongoose';
import { JwtAuthGuard, OptionalJwtAuthGuard } from '../common/auth.guard';
import { ResponseMessage } from '../common/response.interceptor';
import {
  NewsletterSubscriber,
  NewsletterSubscriberDocument,
} from '../schemas/marketing.schema';
import { Order, OrderDocument } from '../schemas/order.schema';
import { OrdersService } from './orders.service';

class OrderItemDto {
  @IsOptional()
  @IsString()
  variantId?: string;

  @IsOptional()
  @IsString()
  sku?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;
}

class CreateOrderDto {
  @IsArray()
  @ArrayMinSize(1, { message: 'Your cart is empty.' })
  @ValidateNested({ each: true })
  @Type(() => OrderItemDto)
  items: OrderItemDto[];

  @IsString()
  @MinLength(2, { message: 'Please enter your full name.' })
  shippingName: string;

  @IsString()
  @Matches(/^[0-9+\-\s()]{8,16}$/, {
    message: 'Please enter a valid phone number (8-15 digits).',
  })
  shippingPhone: string;

  @IsOptional()
  @IsEmail({}, { message: 'Please enter a valid email address.' })
  guestEmail?: string;

  @IsString()
  @MinLength(3, { message: 'Please enter your street / house address.' })
  shippingLine1: string;

  @IsOptional()
  @IsString()
  shippingLine2?: string;

  @IsString()
  @MinLength(2, { message: 'Please enter your city.' })
  shippingCity: string;

  @IsString()
  @MinLength(2, { message: 'Please enter your state.' })
  shippingState: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'Please enter a valid 6-digit PIN code.' })
  shippingPincode: string;

  @IsIn(['COD', 'ONLINE', 'UPI', 'CARD'], {
    message: 'Please select a valid payment method.',
  })
  paymentMethod: string;

  @IsOptional()
  @IsString()
  couponCode?: string;
}

class ValidateCouponDto {
  @IsString()
  @MinLength(1, { message: 'Please enter a coupon code.' })
  code: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  subtotal: number;
}

class NewsletterDto {
  @IsEmail({}, { message: 'Please enter a valid email address.' })
  email: string;
}

class ReturnRequestDto {
  @IsString()
  orderId: string;

  @IsString()
  @MinLength(3, { message: 'Please provide a reason for your return request.' })
  reason: string;
}

@ApiTags('Orders & Checkout')
@Controller()
export class OrdersController {
  constructor(
    private ordersService: OrdersService,
    @InjectModel(Order.name) private orderModel: Model<OrderDocument>,
    @InjectModel(NewsletterSubscriber.name)
    private newsletterModel: Model<NewsletterSubscriberDocument>,
  ) {}

  @Get('pincode/check')
  @ResponseMessage('Delivery availability checked.')
  checkPincode(@Query('pincode') pincode: string) {
    return this.ordersService.checkPincode(pincode);
  }

  @Post('coupons/validate')
  @ResponseMessage('Coupon applied successfully.')
  async validateCoupon(@Body() body: ValidateCouponDto) {
    const coupon = await this.ordersService.validateCoupon(
      body.code,
      body.subtotal,
    );
    return { coupon };
  }

  @Post('newsletter')
  @ResponseMessage('Subscribed to Aranya Organics Journal!')
  async subscribe(@Body() body: NewsletterDto) {
    await this.newsletterModel.findOneAndUpdate(
      { email: body.email.toLowerCase().trim() },
      { email: body.email.toLowerCase().trim(), isActive: true },
      { upsert: true },
    );
    return { ok: true };
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Post('orders')
  @ResponseMessage('Order placed successfully!')
  async createOrder(
    @Body() body: CreateOrderDto,
    @Req() req: { user?: { userId: string } },
  ) {
    const order = await this.ordersService.createOrder(body, req.user?.userId);
    return { order };
  }

  @Get('orders/:id/invoice')
  @Header('Content-Type', 'text/html; charset=utf-8')
  async getInvoice(@Param('id') id: string) {
    const order = await this.orderModel.findById(id).lean();
    if (!order) throw new NotFoundException('Order not found');
    const inr = (n: number) =>
      new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
      }).format(n || 0);

    const rows = order.items
      .map(
        (i, idx) =>
          `<tr><td>${idx + 1}</td><td><strong>${i.productName}</strong><br/><small>${i.variantName} · ${i.sku}</small></td><td style="text-align:center">${i.quantity}</td><td style="text-align:right">${inr(i.unitPrice)}</td><td style="text-align:right">${i.gstRate}% (${inr(i.gstAmount)})</td><td style="text-align:right"><strong>${inr(i.totalPrice)}</strong></td></tr>`,
      )
      .join('');

    return `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Invoice ${order.orderNumber}</title><style>body{font-family:system-ui,sans-serif;max-width:800px;margin:32px auto;padding:24px;color:#26352B}h1{color:#285943}table{width:100%;border-collapse:collapse;margin-top:20px}th,td{border-bottom:1px solid #E9DDC5;padding:10px 8px;font-size:13px;text-align:left}th{background:#F8F7F1;color:#285943}</style></head><body><h1>Aranya Organics — Tax Invoice</h1><p><strong>Invoice #:</strong> INV-${order.orderNumber} | <strong>Order #:</strong> ${order.orderNumber}</p><p><strong>Customer:</strong> ${order.shippingName}, ${order.shippingLine1}, ${order.shippingCity}, ${order.shippingState} - ${order.shippingPincode}</p><table><thead><tr><th>#</th><th>Item</th><th>Qty</th><th style="text-align:right">Price</th><th style="text-align:right">GST</th><th style="text-align:right">Total</th></tr></thead><tbody>${rows}</tbody></table><p style="text-align:right;margin-top:16px"><strong>CGST:</strong> ${inr(order.cgstAmount)} | <strong>SGST:</strong> ${inr(order.sgstAmount)} | <strong>IGST:</strong> ${inr(order.igstAmount)}<br/><strong style="font-size:18px;color:#285943">Grand Total: ${inr(order.totalAmount)}</strong></p><button onclick="window.print()" style="background:#285943;color:#fff;border:none;padding:8px 16px;border-radius:6px;cursor:pointer">Print / Save PDF</button></body></html>`;
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Get('account/orders')
  @ResponseMessage('Order history fetched successfully.')
  async myOrders(@Req() req: { user: { userId: string } }) {
    const orders = await this.ordersService.getCustomerOrders(req.user.userId);
    return { orders };
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('account/returns')
  @ResponseMessage('Return request submitted successfully.')
  requestReturn(
    @Req() req: { user: { userId: string } },
    @Body() body: ReturnRequestDto,
  ) {
    return this.ordersService.requestReturn(
      req.user.userId,
      body.orderId,
      body.reason,
    );
  }
}
