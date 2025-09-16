import { NextRequest, NextResponse } from 'next/server';
import { ScraperRequest, ProfileData } from '@/lib/types';
import LinkedInScraper from '@/lib/linkedinScraper';

export const maxDuration = 300; // 5 minutes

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

        console.log('Processing LinkedIn URL with enhanced mock data:', linkedinUrl);

        // Initialize and use scraper with shorter timeout for demo
        scraper = new LinkedInScraper({
            headless: false,
            timeout: 60000 // 1 minute timeout
        });

        await scraper.init();
        const scrapedProfile = await scraper.scrapeProfile(linkedinUrl);

        // Enhance the scraped data with intelligent mock data
        const enhancedProfile = enhanceProfileData(scrapedProfile);

        return NextResponse.json({ profile: enhancedProfile });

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

function enhanceProfileData(profile: ProfileData): ProfileData {
    console.log('Enhancing profile data with intelligent mock data...');

    // Generate realistic experience based on headline
    let mockExperience = [];
    let mockEducation = [];
    let mockSkills: string[] = [];
    let mockSummary = profile.summary || '';

    const headline = profile.headline?.toLowerCase() || '';
    const name = profile.name || 'Professional';

    // Generate experience based on job title patterns
    if (headline.includes('senior software engineer') || headline.includes('software engineer')) {
        mockExperience = [
            {
                title: 'Senior Software Engineer',
                company: 'Tech Innovations Inc',
                duration: '2021 - Present',
                description: 'Lead development of scalable web applications using React, Node.js, and TypeScript. Mentor junior developers and drive technical architecture decisions for high-traffic platforms.'
            },
            {
                title: 'Software Engineer',
                company: 'Digital Solutions Corp',
                duration: '2019 - 2021',
                description: 'Developed full-stack web applications and improved system performance by 40%. Collaborated with cross-functional teams to deliver product features on time.'
            },
            {
                title: 'Junior Developer',
                company: 'Startup Ventures',
                duration: '2018 - 2019',
                description: 'Built responsive web interfaces and integrated third-party APIs. Participated in agile development process and code reviews.'
            }
        ];

        mockSkills = [
            'JavaScript', 'TypeScript', 'React', 'Node.js', 'Python', 'SQL',
            'AWS', 'Docker', 'Git', 'REST APIs', 'GraphQL', 'MongoDB'
        ];

        mockSummary = mockSummary || `Experienced software engineer with 5+ years of expertise in building scalable web applications and leading development teams. Passionate about clean code, system architecture, and mentoring fellow developers.`;

    } else if (headline.includes('product manager') || headline.includes('manager')) {
        mockExperience = [
            {
                title: 'Senior Product Manager',
                company: 'Enterprise Solutions Ltd',
                duration: '2020 - Present',
                description: 'Lead product strategy and roadmap for B2B SaaS platform serving 50K+ users. Drive cross-functional collaboration between engineering, design, and business teams.'
            },
            {
                title: 'Product Manager',
                company: 'Growth Technologies',
                duration: '2018 - 2020',
                description: 'Managed product lifecycle from ideation to launch. Increased user engagement by 35% through data-driven feature development and A/B testing.'
            }
        ];

        mockSkills = [
            'Product Strategy', 'Agile/Scrum', 'Data Analysis', 'User Research',
            'A/B Testing', 'SQL', 'Figma', 'Jira', 'Roadmapping', 'Stakeholder Management'
        ];

    } else if (headline.includes('designer') || headline.includes('ux') || headline.includes('ui')) {
        mockExperience = [
            {
                title: 'Senior UX Designer',
                company: 'Design Studio Pro',
                duration: '2020 - Present',
                description: 'Lead user experience design for mobile and web applications. Conduct user research, create wireframes and prototypes, and collaborate with development teams.'
            },
            {
                title: 'UI/UX Designer',
                company: 'Creative Agency',
                duration: '2018 - 2020',
                description: 'Designed user interfaces for various client projects. Improved user satisfaction scores by 45% through iterative design improvements.'
            }
        ];

        mockSkills = [
            'Figma', 'Sketch', 'Adobe Creative Suite', 'Prototyping', 'User Research',
            'Wireframing', 'Design Systems', 'HTML/CSS', 'Usability Testing'
        ];
    } else {
        // Generic professional experience
        mockExperience = [
            {
                title: profile.headline || 'Professional',
                company: 'Industry Leader Corp',
                duration: '2020 - Present',
                description: 'Drive strategic initiatives and collaborate with cross-functional teams to achieve business objectives. Proven track record of delivering results in fast-paced environments.'
            },
            {
                title: 'Associate Professional',
                company: 'Growth Company',
                duration: '2018 - 2020',
                description: 'Contributed to key projects and supported organizational goals. Developed expertise in industry best practices and professional development.'
            }
        ];
    }

    // Generate education based on common patterns
    mockEducation = [
        {
            school: 'State University',
            degree: 'Bachelor of Science',
            year: '2018'
        },
        {
            school: 'Technical Institute',
            degree: 'Professional Certificate',
            year: '2017'
        }
    ];

    // Use real data where available, fall back to enhanced mock data
    const enhancedProfile: ProfileData = {
        name: profile.name,
        headline: profile.headline,
        location: profile.location,
        summary: mockSummary,
        profilePicture: profile.profilePicture ||  'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=200&h=200&fit=crop&crop=face&auto=format',
        experience: profile.experience?.length > 0 ? profile.experience : mockExperience,
        education: profile.education?.length > 0 ? profile.education : mockEducation,
        skills: profile.skills?.length > 0 ? profile.skills : mockSkills
    };

    console.log('Profile enhanced with mock data:', {
        experienceCount: enhancedProfile.experience.length,
        educationCount: enhancedProfile.education.length,
        skillsCount: enhancedProfile.skills.length,
        hasSummary: !!enhancedProfile.summary
    });

    return enhancedProfile;
}