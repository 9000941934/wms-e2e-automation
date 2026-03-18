import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';

export interface CsvOrderRow {
  routeAttribute: string;
  street?: string;
  city: string;
  state: string;
  zipCode: string;
  orderType: string;
  expectedShipDate?: string;
  estArrivalDate?: string;
  upcQty: string;
}

export const CSV_HEADER = 'routAtt,Street(line1),city,state,zipCode,orderType,expectedShipDate,estArrivalDate,upcQty';

export function buildCsvRow(row: CsvOrderRow): string {
  return [
    row.routeAttribute,
    row.street ?? '',
    row.city,
    row.state,
    row.zipCode,
    row.orderType,
    row.expectedShipDate ?? '',
    row.estArrivalDate ?? '',
    row.upcQty,
  ].join(',');
}

export function buildCsvContent(rows: CsvOrderRow[]): string {
  return [CSV_HEADER, ...rows.map(buildCsvRow)].join('\n');
}

export async function writeCsvToTempFile(rows: CsvOrderRow[]): Promise<string> {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'e2e-csv-'));
  const filePath = path.join(tmpDir, 'test-orders.csv');
  await fs.writeFile(filePath, buildCsvContent(rows), 'utf-8');
  return filePath;
}
