import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ProductOrmEntity } from '../modules/products/infrastructure/persistence/product.orm-entity.js';
import { ProductSeeder } from './product.seeder.js';

@Module({
  imports: [TypeOrmModule.forFeature([ProductOrmEntity])],
  providers: [ProductSeeder],
})
export class DatabaseModule {}
