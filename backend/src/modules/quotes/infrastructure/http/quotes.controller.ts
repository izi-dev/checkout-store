import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { map } from '../../../../shared/domain/result.js';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/result-to-http.js';
import { GetQuoteUseCase } from '../../application/get-quote.use-case.js';
import { OrderItemsBody } from './order-items.body.js';
import { QuoteResponse } from './quote.response.js';

@ApiTags('quotes')
@Controller('quotes')
export class QuotesController {
  constructor(private readonly getQuote: GetQuoteUseCase) {}

  /** Prices the cart. A POST because the cart is a body, but it is safe: it changes nothing. */
  @Post()
  @HttpCode(200)
  @ApiOkResponse({ type: QuoteResponse })
  @ApiBadRequestResponse({ description: 'Invalid items' })
  @ApiNotFoundResponse({ description: 'A product does not exist' })
  @ApiConflictResponse({ description: 'Not enough stock' })
  async quote(@Body() body: OrderItemsBody): Promise<QuoteResponse> {
    return unwrapOrThrow(map(await this.getQuote.execute(body.items), QuoteResponse.from));
  }
}
