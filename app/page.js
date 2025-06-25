'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import { ThemeToggle } from '@/components/theme-toggle';
import { Loader2, Globe, Zap, Search, BarChart3 } from 'lucide-react';

export default function Home() {
  // State management for form and loading states
  const [url, setUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  // Handle form submission and API call to analyze website
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!url.trim()) return;

    setIsLoading(true);
    setError('');

    try {
      // Call the analysis API endpoint
      const response = await fetch('/api/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: url.trim() }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to analyze website');
      }

      // Store analysis results in session storage for the results page
      sessionStorage.setItem('analysisData', JSON.stringify(data));
      router.push('/results');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsLoading(false);
    }
  };

  // Validate URL format using browser's URL constructor
  const isValidUrl = (string) => {
    try {
      new URL(string);
      return true;
    } catch (_) {
      return false;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
      {/* Application Header with Logo and Theme Toggle */}
      <header className="flex justify-between items-center p-6 max-w-7xl mx-auto">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
            <Globe className="w-5 h-5 text-primary-foreground" />
          </div>
          <span className="text-xl font-bold">SiteScope</span>
        </div>
        <div>
          {' '}
          <a
            href="https://github.com/Tesha-R/sitescope"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="View on GitHub"
            className="mr-5"
          >
            Github
          </a>
          <ThemeToggle />
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-5xl mx-auto px-6 py-12">
        {/* Hero Section with Value Proposition */}
        <div className="text-center space-y-6 mb-12">
          <div className="space-y-4">
            <h1 className="text-4xl md:text-6xl font-bold bg-gradient-to-r from-primary via-primary/80 to-primary/60 bg-clip-text text-transparent leading-tight">
              Quick visual audit of any website's styles.
            </h1>
            <p className="text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
              See the core building blocks like colors, typography and more. Use
              it to understand design patterns, spot inconsistencies, or start a
              new system.
            </p>
          </div>
        </div>

        {/* URL Input Form */}
        <Card className="max-w-2xl mx-auto shadow-lg border-2 transition-all duration-300 hover:shadow-xl">
          <CardContent className="p-8">
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <label
                  htmlFor="website-url"
                  className="text-md font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  Website URL
                </label>
                <div className="relative">
                  <Input
                    id="website-url"
                    type="url"
                    placeholder="https://example.com"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    className="text-lg h-14 pl-12 pr-4 transition-all duration-200 focus:ring-2 focus:ring-primary/20"
                    disabled={isLoading}
                  />
                  <Globe className="absolute left-4 top-1/2 transform -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                </div>
                {/* URL Validation Error */}
                {url && !isValidUrl(url) && (
                  <p className="text-sm text-destructive">
                    Please enter a valid URL
                  </p>
                )}
                {/* API Error Display */}
                {error && <p className="text-sm text-destructive">{error}</p>}
              </div>

              {/* Submit Button with Loading State */}
              <Button
                type="submit"
                className="w-full h-12 text-white text-lg font-medium transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] bg-indigo-600"
                disabled={isLoading || !url.trim() || !isValidUrl(url)}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                    Analyzing Website...
                  </>
                ) : (
                  <>
                    <Search className="mr-2 h-5 w-5" />
                    Generate Analysis
                  </>
                )}
              </Button>
            </form>

            {/* Loading State Indicator */}
            {isLoading && (
              <div className="mt-6 p-6 bg-muted/30 rounded-lg border border-dashed border-muted-foreground/30">
                <div className="flex items-center justify-center space-x-3 text-muted-foreground">
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                    <div className="w-2 h-2 bg-primary rounded-full animate-bounce"></div>
                  </div>
                  <span className="text-sm font-medium">
                    Processing your request...
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </main>

      {/* Application Footer */}
      <footer className="text-center py-8 text-muted-foreground">
        <p>
          Built with prompts, frontend refinement, and had fun doing it 🚀.{' '}
          <br /> For those who care about clarity and consistency
        </p>
      </footer>
    </div>
  );
}
