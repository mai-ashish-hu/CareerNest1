export interface ScrapedCourse {
    title: string;
    platform: string;
    rating: string;
    originalPrice: string;
    courseUrl: string;
}

export async function scrapeFreeCourses(): Promise<ScrapedCourse[]> {
    // The previous scraper implementation is absent in this checkout.
    // Return an empty list so the scheduler remains safe and the server builds.
    return [];
}
