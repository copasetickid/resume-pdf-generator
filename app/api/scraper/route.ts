import { NextRequest, NextResponse } from 'next/server';
import { ScraperRequest } from '@/lib/types';
import LinkedInScraper from '@/lib/linkedinScraper';

export const maxDuration = 300;

export async function POST(request: NextRequest) {
    let scraper: LinkedInScraper | null = null;

    try {
        const { linkedinUrl }: ScraperRequest = await request.json();

        if (!linkedinUrl) {
            return NextResponse.json(
                { error: 'LinkedIn URL is required' },
                { status: 400 }
            );
        }

        if (!linkedinUrl.includes('linkedin.com')) {
            return NextResponse.json(
                { error: 'Please provide a valid LinkedIn URL' },
                { status: 400 }
            );
        }

        console.log('Processing LinkedIn URL:', linkedinUrl);

        scraper = new LinkedInScraper({ headless: false, timeout: 60000 });
        await scraper.init();
        const profile = await scraper.scrapeProfile(linkedinUrl);

        return NextResponse.json({ profile });

    } catch (error) {
        console.error('API Error:', error);
        return NextResponse.json(
            { error: 'Failed to process LinkedIn profile. Please try again.' },
            { status: 500 }
        );
    } finally {
        if (scraper) {
            await scraper.close();
        }
    }
}