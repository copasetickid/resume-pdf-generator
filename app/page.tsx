`use client`;

export default function Home() {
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
              <input
                  type="url"
                  placeholder="Enter LinkedIn profile URL..."
                  className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-linkedin-blue focus:border-transparent"
              />
              <button className="mt-4 w-full bg-linkedin-blue text-white py-3 px-6 rounded-lg hover:bg-linkedin-dark transition-colors">
                Generate Resume
              </button>
            </div>
          </div>
        </div>
      </div>
  )
}