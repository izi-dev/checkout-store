import { Controller, Get, Query } from '@nestjs/common';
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
import { GetQuoteQuery } from './get-quote.query.js';
import { QuoteResponse } from './quote.response.js';

@ApiTags('quotes')
@Controller('quotes')
export class QuotesController {
  constructor(private readonly getQuote: GetQuoteUseCase) {}

  /** Read-only and idempotent, so it is a GET: the payment summary uses it. */
  @Get()
  @ApiOkResponse({ type: QuoteResponse })
  @ApiBadRequestResponse({ description: 'Invalid productId or quantity' })
  @ApiNotFoundResponse({ description: 'Product not found' })
  @ApiConflictResponse({ description: 'Not enough stock' })
  async quote(@Query() query: GetQuoteQuery): Promise<QuoteResponse> {
    const result = await this.getQuote.execute(query);
    return unwrapOrThrow(map(result, QuoteResponse.from));
  }
}
