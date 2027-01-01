import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CatalogService } from './catalog.service';
import { JwtAuthGuard } from '../common/auth.guard';
import { ResponseMessage } from '../common/response.interceptor';

@ApiTags('Storefront Catalog')
@Controller()
export class CatalogController {
  constructor(private catalogService: CatalogService) {}

  @Get('storefront/settings')
  @ResponseMessage('Storefront settings fetched successfully.')
  getPublicSettings() {
    return this.catalogService.getPublicSettings();
  }

  @Get('storefront/return-policy')
  @ResponseMessage('Return policy fetched successfully.')
  getReturnPolicy() {
    return this.catalogService.getReturnPolicy();
  }

  @Get('storefront/sections')
  @ResponseMessage('Homepage sections fetched successfully.')
  getHomepageSections() {
    return this.catalogService.getHomepageSections();
  }

  @Get('categories')
  @ResponseMessage('Categories fetched successfully.')
  getCategories() {
    return this.catalogService.listCategoriesAndBrands();
  }

  @Get('products')
  @ResponseMessage('Products fetched successfully.')
  listProducts(
    @Query('q') q?: string,
    @Query('category') category?: string,
    @Query('brand') brand?: string,
    @Query('minPrice') minPrice?: string,
    @Query('maxPrice') maxPrice?: string,
    @Query('inStock') inStock?: string,
    @Query('onSale') onSale?: string,
    @Query('minRating') minRating?: string,
    @Query('sort') sort?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.catalogService.listProducts({
      q,
      category,
      brand,
      minPrice: minPrice ? Number(minPrice) : undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      inStock: inStock === 'true',
      onSale: onSale === 'true',
      minRating: minRating ? Number(minRating) : undefined,
      sort,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 12,
    });
  }

  @Get('products/:slug')
  @ResponseMessage('Product details fetched successfully.')
  getProduct(@Param('slug') slug: string) {
    return this.catalogService.getBySlug(slug);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @Post('products/:slug/reviews')
  @ResponseMessage('Thank you! Your review has been posted.')
  addReview(
    @Param('slug') slug: string,
    @Req() req: { user: { userId: string; name: string } },
    @Body() body: { rating: number; title?: string; comment: string },
  ) {
    return this.catalogService.addReview(slug, req.user, body);
  }
}
