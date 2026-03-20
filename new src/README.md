# ASP.NET Core 8 Conversion

This folder contains an ASP.NET Core 8 version of the original Node/Express server.

## Included Endpoints

- `POST /api/save-image`
- `GET /api/images`
- `GET /api/stats`
- Static files from `wwwroot`
- Static generated images from `public/image_generate` via `/image_generate/*`

## Run Locally

1. Put your built frontend files (`index.html`, `assets/*`) into `wwwroot`.
2. Run:
   - `dotnet restore`
   - `dotnet run`

Default URL in development is `http://localhost:3000`.

## Publish

1. Ensure `wwwroot` already contains frontend build output.
2. Run:
   - `dotnet publish -c Release -o out`
3. Deploy the `out` folder to your ASP.NET Core hosting.

## Notes

- Uploaded/generated PNG files are stored in `public/image_generate`.
- Image activity log is written to `public/temp.txt`.
