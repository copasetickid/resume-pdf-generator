import { NextRequest, NextResponse } from 'next/server';
import { ScraperRequest, } from '@/lib/types';
import LinkedInScraper from "@/lib/linkedinScraper";

//10 minutes for scrapping including login time
export const maxDuration = 900;

export async function POST(request: NextRequest) {
    let scraper: LinkedInScraper | null = null;

    try {
        const { linkedinUrl }: ScraperRequest = await request.json();

        // Return an error if no url is present
        if (!linkedinUrl) {
            return NextResponse.json(
                { error: 'LinkedIn URL is required' },
                { status: 400 }
            );
        }

        // Validate the url is a LinkedIn domain
        if (!linkedinUrl.includes('linkedin.com')) {
            return NextResponse.json(
                { error: 'Please provide a valid LinkedIn URL' },
                { status: 400 }
            );
        }

        console.log('Processing LinkedIn URL:', linkedinUrl);

        scraper = new LinkedInScraper({
            headless: false,
            timeout: 480000
        });
        await scraper.init();

        console.log('🔍 Starting profile scraping...');
        console.log('⏰ Allowing up to 10 minutes for complete data extraction...');
        const linkedinProfile = await scraper.scrapeProfile(linkedinUrl);

        return NextResponse.json({ profile:  linkedinProfile });

    } catch (error) {
        console.error('API Error:', error);

        // Return specific error messages
        if (error instanceof Error) {
            if (error.message.includes('authentication')) {
                return NextResponse.json(
                    { error: 'LinkedIn requires sign-in. Please try a public profile.' },
                    { status: 403 }
                );
            }

            if (error.message.includes('not found')) {
                return NextResponse.json(
                    { error: 'LinkedIn profile not found. Please check the URL.' },
                    { status: 404 }
                );
            }

            if (error.message.includes('timeout') || error.message.includes('Navigation timeout')) {
                return NextResponse.json(
                    { error: 'Request timed out. LinkedIn may be slow or blocking the request. Please try again.' },
                    { status: 408 }
                );
            }
        }

        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    } finally {
        if (scraper) {
            await scraper.close();
        }
    }
}