import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import { map } from '../../../../shared/domain/result.js';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/result-to-http.js';
import { CreateTransactionUseCase } from '../../application/create-transaction.use-case.js';
import { GetTransactionUseCase } from '../../application/get-transaction.use-case.js';
import { CreateTransactionBody } from './create-transaction.body.js';
import { TransactionResponse } from './transaction.response.js';

const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{8,64}$/;

@ApiTags('transactions')
@Controller('transactions')
export class TransactionsController {
  constructor(
    private readonly createTransaction: CreateTransactionUseCase,
    private readonly getTransaction: GetTransactionUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'Client-generated key (8–64 chars). Retries with the same key return the same transaction.',
  })
  @ApiCreatedResponse({
    type: TransactionResponse,
    description: 'Transaction created. Its status may be PENDING (poll GET /transactions/:id) or final.',
  })
  @ApiBadRequestResponse({ description: 'Invalid body or Idempotency-Key' })
  @ApiNotFoundResponse({ description: 'Product not found' })
  @ApiConflictResponse({ description: 'Not enough stock' })
  async create(
    @Body() body: CreateTransactionBody,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<TransactionResponse> {
    if (idempotencyKey !== undefined && !IDEMPOTENCY_KEY.test(idempotencyKey)) {
      throw new BadRequestException('Idempotency-Key must be 8-64 characters [A-Za-z0-9_-]');
    }
    const result = await this.createTransaction.execute({ ...body, idempotencyKey: idempotencyKey ?? null });
    return unwrapOrThrow(map(result, TransactionResponse.from));
  }

  @Get(':id')
  @ApiOkResponse({ type: TransactionResponse, description: 'Syncs a PENDING transaction with the gateway' })
  @ApiNotFoundResponse()
  async findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<TransactionResponse> {
    return unwrapOrThrow(map(await this.getTransaction.execute(id), TransactionResponse.from));
  }
}
