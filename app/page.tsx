'use client';

import { useState } from 'react';
import axios from 'axios';
import { ProfileData} from "@/lib/types";
import PdfGenerator from '@/components/PdfGenerator';

export default function Home() {
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [profileData, setProfileData] = useState<ProfileData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async(e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if(!linkedinUrl.trim()) {
      setError("Please enter a Linkedin Url")
      return;
    }

    setLoading(true);
    setError(null);
    setProfileData(null);

    try {
      const response = await axios.post("/api/scraper", {
        linkedinUrl: linkedinUrl.trim(),
      }, {
        timeout: 600000
      });
      console.log(response);
      setProfileData(response.data.profile);
    } catch(e: any) {
      if(e.response?.data?.error) {
        setError(e.response.data.error);
      } else {
        setError('Please try again later.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
      <div className="min-h-screen bg-gray-50">
        <div className="container mx-auto px-4 py-8">
          <header className="text-center mb-8">
            <h1 className="text-4xl font-bold text-gray-900 mb-2">
              LinkedIn Resume Generator
            </h1>
            <p className="text-lg text-gray-600">
              Transform your LinkedIn profile into a professional PDF resume
            </p>
          </header>

          <div className="max-w-2xl mx-auto">
            <div className="bg-white rounded-lg shadow-md p-6">
              <h2 className="text-xl font-semibold mb-4">Get Started</h2>
              <form onSubmit={handleSubmit}>
                <input
                    type="url"
                    placeholder="Enter LinkedIn profile URL..."
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-linkedin-blue focus:border-transparent"
                    disabled={loading}
                />


                <button
                    type="submit"
                    disabled={loading}
                    className={`mt-4 w-full py-3 px-6 rounded-lg transition-colors ${
                        loading
                            ? 'bg-gray-400 cursor-not-allowed'
                            : 'bg-blue-600 hover:bg-blue-700'
                    } text-white`}>
                  {loading ? "Scraping Linkedin...(1-2 minutes)" : 'Generate Resume'}
                </button>
              </form>
            </div>

            {/* Loading State */}
            {loading && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
                  <div className="flex items-center">
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600 mr-3"></div>
                    <span className="text-blue-800">Scraping LinkedIn profile...
                       <p className="text-blue-700 text-sm mt-1">
                    This may take 3-10 minutes. Browser will open - you may need to log into LinkedIn manually.
                    After login, additional time needed for complete data extraction.
                  </p>

                    </span>
                  </div>
                </div>
            )}

            {/* Error State */}
            {error && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6">
                  <h3 className="text-red-800 font-semibold">Error</h3>
                  <p className="text-red-700">{error}</p>
                </div>
            )}

            {/* Success State - Profile Data */}
            {profileData && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-6">
                  <h3 className="text-green-800 font-semibold mb-4">✅ Profile Scraped Successfully!</h3>

                  <div className="space-y-3">
                    <div>
                      <strong className="text-gray-700">Name:</strong> {profileData.name}
                    </div>
                    <div>
                      <strong className="text-gray-700">Headline:</strong> {profileData.headline}
                    </div>
                    <div>
                      <strong className="text-gray-700">Location:</strong> {profileData.location}
                    </div>
                    <div>
                      <strong className="text-gray-700">Summary:</strong> {profileData.summary}
                    </div>

                    {profileData.experience.length > 0 && (
                        <div>
                          <strong className="text-gray-700">Experience:</strong>
                          <ul className="mt-2 space-y-2">
                            {profileData.experience.map((exp, index) => (
                                <li key={index} className="bg-white p-3 rounded border">
                                  <div className="font-medium">{exp.title} at {exp.company}</div>
                                  <div className="text-sm text-gray-600">{exp.duration}</div>
                                  <div className="text-sm mt-1">{exp.description}</div>
                                </li>
                            ))}
                          </ul>
                        </div>
                    )}
                  </div>

                  <PdfGenerator profileData={profileData} />
                </div>



            )}


          </div>
        </div>
      </div>
  )
}