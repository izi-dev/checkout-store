import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, UseGuards } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiProperty,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { IsIn } from 'class-validator';
import { map } from '../../../../shared/domain/result.js';
import { AdminKeyGuard } from '../../../../shared/infrastructure/http/admin-key.guard.js';
import { unwrapOrThrow } from '../../../../shared/infrastructure/http/result-to-http.js';
import { maskPhone } from '../../../customers/domain/customer.js';
import { GetDeliveryUseCase, UpdateDeliveryStatusUseCase } from '../../application/delivery.use-cases.js';
import type { Delivery, DeliveryStatus } from '../../domain/delivery.js';

export class UpdateDeliveryBody {
  @ApiProperty({ enum: ['SHIPPED', 'DELIVERED'] })
  @IsIn(['SHIPPED', 'DELIVERED'])
  status: Extract<DeliveryStatus, 'SHIPPED' | 'DELIVERED'>;
}

export class DeliveryResponse {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ format: 'uuid' }) transactionId: string;
  @ApiProperty() recipientName: string;
  @ApiProperty({ example: '******4567' }) phone: string;
  @ApiProperty() address: string;
  @ApiProperty() city: string;
  @ApiProperty() region: string;
  @ApiProperty({ enum: ['AWAITING_PAYMENT', 'PREPARING', 'SHIPPED', 'DELIVERED', 'CANCELLED'] })
  status: DeliveryStatus;

  static from(delivery: Delivery): DeliveryResponse {
    return Object.assign(new DeliveryResponse(), { ...delivery, phone: maskPhone(delivery.phone) });
  }
}

@ApiTags('deliveries')
@Controller('deliveries')
export class DeliveriesController {
  constructor(
    private readonly getDelivery: GetDeliveryUseCase,
    private readonly updateDeliveryStatus: UpdateDeliveryStatusUseCase,
  ) {}

  @Get(':id')
  @ApiOkResponse({ type: DeliveryResponse })
  @ApiNotFoundResponse()
  async findOne(@Param('id', new ParseUUIDPipe({ version: '4' })) id: string): Promise<DeliveryResponse> {
    return unwrapOrThrow(map(await this.getDelivery.execute(id), DeliveryResponse.from));
  }

  /** Back-office operation: move a paid order through shipping. */
  @Patch(':id')
  @UseGuards(AdminKeyGuard)
  @ApiHeader({ name: 'X-Admin-Key', required: true })
  @ApiOkResponse({ type: DeliveryResponse })
  @ApiBadRequestResponse({ description: 'Invalid status or transition' })
  @ApiUnauthorizedResponse()
  @ApiNotFoundResponse()
  async update(
    @Param('id', new ParseUUIDPipe({ version: '4' })) id: string,
    @Body() body: UpdateDeliveryBody,
  ): Promise<DeliveryResponse> {
    return unwrapOrThrow(
      map(await this.updateDeliveryStatus.execute(id, body.status), DeliveryResponse.from),
    );
  }
}
