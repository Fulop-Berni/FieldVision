import { Controller, Get, Query } from '@nestjs/common';
import { WeatherService } from './weather.service';

@Controller('weather')
export class WeatherController {
  constructor(private readonly service: WeatherService) {}

  @Get('current')
  current(@Query('lat') lat: string, @Query('lng') lng: string) {
    return this.service.current(lat, lng);
  }

  @Get('forecast')
  forecast(
    @Query('lat') lat: string,
    @Query('lng') lng: string,
    @Query('days') days?: string,
  ) {
    return this.service.forecast(lat, lng, days);
  }
}
