import taxonomy from '../../data/taxonomy.json';

export function GET() {
  return new Response(JSON.stringify(taxonomy), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}
