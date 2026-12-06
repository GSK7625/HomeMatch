using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HomeMatch.Modules.Listings.Infrastructure.Persistence.Migrations
{
    /// <inheritdoc />
    public partial class DropUniqueListingSlugAndStripRandomSuffix : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ux_listings_slug",
                schema: "listings",
                table: "listings");

            migrationBuilder.CreateIndex(
                name: "ix_listings_slug",
                schema: "listings",
                table: "listings",
                column: "slug");

            migrationBuilder.Sql(
                """
                UPDATE listings.listings
                SET slug = regexp_replace(slug, '-[0-9a-f]{6}$', '')
                WHERE slug ~ '.+-[0-9a-f]{6}$';
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "ix_listings_slug",
                schema: "listings",
                table: "listings");

            migrationBuilder.Sql(
                """
                UPDATE listings.listings
                SET slug = rtrim(left(slug, 299 - char_length(id::text)), '-') || '-' || id::text;
                """);

            migrationBuilder.CreateIndex(
                name: "ux_listings_slug",
                schema: "listings",
                table: "listings",
                column: "slug",
                unique: true);
        }
    }
}
