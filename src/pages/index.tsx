import Link from 'next/link'

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center px-4">
      <div className="max-w-2xl w-full text-center">
        <div className="bg-white rounded-2xl shadow-lg p-12">
          <h1 className="text-5xl font-bold text-gray-900 mb-4">
            Mandarin Pronunciation Coach
          </h1>
          <p className="text-xl text-gray-600 mb-8">
            Practice your Mandarin pronunciation with AI-powered feedback
          </p>

          <div className="space-y-4">
            <Link
              href="/practice"
              className="inline-block w-full px-8 py-4 bg-blue-600 text-white text-lg font-semibold rounded-lg hover:bg-blue-700 transition-colors"
            >
              Start Practicing →
            </Link>

            <div className="grid grid-cols-3 gap-4 mt-8 pt-8 border-t border-gray-200">
              <div className="text-center">
                <div className="text-3xl mb-2">🎤</div>
                <p className="text-sm text-gray-600">Record Audio</p>
              </div>
              <div className="text-center">
                <div className="text-3xl mb-2">🤖</div>
                <p className="text-sm text-gray-600">AI Analysis</p>
              </div>
              <div className="text-center">
                <div className="text-3xl mb-2">📊</div>
                <p className="text-sm text-gray-600">Get Feedback</p>
              </div>
            </div>
          </div>

          <div className="mt-8 text-sm text-gray-500">
            Powered by HelixDB + Wav2Vec2
          </div>
        </div>
      </div>
    </div>
  )
}
