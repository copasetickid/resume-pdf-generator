import { NextRequest, NextResponse } from 'next/server';
import { ScraperRequest, } from '@/lib/types';

export async function POST(request: NextRequest) {
    try {
        const { linkedinUrl }: ScraperRequest = await request.json();

        // Return an error if no url is present
        if (!linkedinUrl) {
            return NextResponse.json(
                { error: 'LinkedIn URL is required' },
                { status: 400 }
            );
        }

        // Validate the url is a linkedin domain
        if (!linkedinUrl.includes('linkedin.com')) {
            return NextResponse.json(
                { error: 'Please provide a valid LinkedIn URL' },
                { status: 400 }
            );
        }

        console.log('Processing LinkedIn URL:', linkedinUrl);


        const linkedinProfile = {};

        return NextResponse.json({ profile:  linkedinProfile });

    } catch (error) {
        console.error('API Error:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}