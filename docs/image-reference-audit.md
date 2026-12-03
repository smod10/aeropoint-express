# Image reference audit

On 2026-12-03, 78 distinct Unsplash image URLs referenced in customer source were checked with HTTP HEAD. The following 14 returned 404; the remaining 64 returned 200. These references also appeared before the deals work, so their failure is external rather than evidence of a source-path rename. Local placeholders in the deal seeds separately replaced the former offer imagery. Owner-provided generic travel/hotel images now replace the failed references.

| Failed URL | Source |
| --- | --- |
| https://images.unsplash.com/photo-1454006639960-1f161357d7f6?w=800&q=80 | `src/data/visaData.ts` |
| https://images.unsplash.com/photo-1503932824905-2eab21711718?w=800&q=80 | `src/data/visaData.ts`, `src/pages/Flights.tsx` |
| https://images.unsplash.com/photo-1513635269975-5969336cd1f7?w=800&q=80 | `src/data/visaData.ts`, `src/pages/Flights.tsx` |
| https://images.unsplash.com/photo-1516550893885-985ae74b3c3e?w=800&q=80 | `src/data/visaData.ts` |
| https://images.unsplash.com/photo-1531138079547-3d11d3f7e0f8?w=800&q=80 | `src/data/visaData.ts` |
| https://images.unsplash.com/photo-1539650116574-75c0c6d0f6f8?w=800&q=80 | `src/data/visaData.ts` |
| https://images.unsplash.com/photo-1542314831-c6a4d142104d?w=2000&q=80 | `src/pages/Hotels.tsx` |
| https://images.unsplash.com/photo-1549449339-1bc0b533e458?w=800&q=80 | `src/pages/Flights.tsx` |
| https://images.unsplash.com/photo-1549880181-59a4413fad88?w=800&q=80 | `src/data/packages.ts` |
| https://images.unsplash.com/photo-1552084117-56a98a9463c6?w=800&q=80 | `src/data/packages.ts` |
| https://images.unsplash.com/photo-1565552643952-b4b600ce36ce?w=800&q=80 | `src/data/packages.ts` |
| https://images.unsplash.com/photo-1571585007114-f46f6fb6426d?w=800&q=80 | `src/data/visaData.ts` |
| https://images.unsplash.com/photo-1581974206967-9384dbaa32b3?w=800&q=80 | `src/data/visaData.ts` |
| https://images.unsplash.com/photo-1586861256632-f8d8f17c2b4c?w=800&q=80 | `src/data/visaData.ts` |
