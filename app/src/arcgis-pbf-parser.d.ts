declare module "arcgis-pbf-parser" {
  export default function decodePbf(data: Uint8Array): {
    featureCollection: GeoJSON.FeatureCollection;
    exceededTransferLimit: boolean;
  };
}
