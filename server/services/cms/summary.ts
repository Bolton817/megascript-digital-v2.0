import { db } from "@/server/db";

/**
 * Aggregated metrics and recent revision history for the CMS Content Hub.
 */
export async function getContentHubSummary() {
  const [
    servicesCount,
    servicesPublishedCount,
    productsCount,
    productsPublishedCount,
    portfolioCount,
    portfolioFeaturedCount,
    testimonialsCount,
    testimonialsApprovedCount,
    pagesCount,
    recentRevisions,
  ] = await Promise.all([
    db.service.count(),
    db.service.count({ where: { status: "PUBLISHED" } }),
    db.product.count(),
    db.product.count({ where: { status: "PUBLISHED" } }),
    db.portfolioProject.count(),
    db.portfolioProject.count({ where: { isFeatured: true, status: "PUBLISHED" } }),
    db.testimonial.count(),
    db.testimonial.count({ where: { isApproved: true, status: "PUBLISHED" } }),
    db.page.count(),
    db.contentRevision.findMany({
      take: 6,
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            displayName: true,
            email: true,
          },
        },
      },
    }),
  ]);

  return {
    servicesCount,
    servicesPublishedCount,
    productsCount,
    productsPublishedCount,
    portfolioCount,
    portfolioFeaturedCount,
    testimonialsCount,
    testimonialsApprovedCount,
    pagesCount,
    recentRevisions,
  };
}
