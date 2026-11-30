/** WGS84 (EPSG:4326); position is ordered as [longitude, latitude]. */
export type GeoJsonPosition = [number, number];

export type GeoJsonPolygon = {
  type: 'Polygon';
  coordinates: GeoJsonPosition[][];
};

export type GeoJsonMultiPolygon = {
  type: 'MultiPolygon';
  coordinates: GeoJsonPosition[][][];
};

export type Wgs84GeoJson = GeoJsonPolygon | GeoJsonMultiPolygon;
