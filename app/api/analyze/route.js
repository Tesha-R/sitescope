import { NextResponse } from 'next/server';

export async function POST(request) {
  try {
    const { url } = await request.json();

    // Validate required URL parameter
    if (!url) {
      return NextResponse.json(
        { error: 'URL is required' },
        { status: 400 }
      );
    }

    // Validate URL format using URL constructor
    try {
      new URL(url);
    } catch {
      return NextResponse.json(
        { error: 'Invalid URL format' },
        { status: 400 }
      );
    }

    // Fetch website content with timeout and proper headers
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);

    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return NextResponse.json(
          { error: `Failed to fetch website: ${response.status} ${response.statusText}` },
          { status: 400 }
        );
      }

      const htmlContent = await response.text();

      // Extract metadata from HTML using regex patterns
      const extractMetadata = (html) => {
        const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i);
        const descriptionMatch = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["'][^>]*>/i);
        const keywordsMatch = html.match(/<meta[^>]*name=["']keywords["'][^>]*content=["']([^"']*)["'][^>]*>/i);
        const viewportMatch = html.match(/<meta[^>]*name=["']viewport["'][^>]*content=["']([^"']*)["'][^>]*>/i);
        const charsetMatch = html.match(/<meta[^>]*charset=["']([^"']*)["'][^>]*>/i) || 
                            html.match(/<meta[^>]*http-equiv=["']Content-Type["'][^>]*content=["']([^"']*)["'][^>]*>/i);

        return {
          title: titleMatch ? titleMatch[1].trim() : '',
          description: descriptionMatch ? descriptionMatch[1].trim() : '',
          keywords: keywordsMatch ? keywordsMatch[1].trim() : '',
          viewport: viewportMatch ? viewportMatch[1].trim() : '',
          charset: charsetMatch ? charsetMatch[1].trim() : ''
        };
      };

      // Count various HTML elements for statistics
      const extractStats = (html) => {
        const elementMatches = html.match(/<[^>]+>/g) || [];
        const imageMatches = html.match(/<img[^>]*>/gi) || [];
        const linkMatches = html.match(/<a[^>]*>/gi) || [];
        const scriptMatches = html.match(/<script[^>]*>/gi) || [];
        const formMatches = html.match(/<form[^>]*>/gi) || [];

        return {
          totalElements: elementMatches.length,
          images: imageMatches.length,
          links: linkMatches.length,
          scripts: scriptMatches.length,
          forms: formMatches.length
        };
      };

      // Extract CSS from inline styles and linked stylesheets
      const extractCSS = async (html, baseUrl) => {
        const styles = [];
        
        // Extract inline CSS from <style> tags
        const inlineStyleMatches = html.match(/<style[^>]*>([\s\S]*?)<\/style>/gi) || [];
        inlineStyleMatches.forEach((match, index) => {
          const contentMatch = match.match(/<style[^>]*>([\s\S]*?)<\/style>/i);
          if (contentMatch) {
            styles.push({
              type: 'inline',
              index,
              content: contentMatch[1].trim()
            });
          }
        });

        // Extract linked CSS files (limit to prevent timeout)
        const linkMatches = html.match(/<link[^>]*rel=["']stylesheet["'][^>]*>/gi) || [];
        
        for (let i = 0; i < Math.min(linkMatches.length, 5); i++) {
          const match = linkMatches[i];
          const hrefMatch = match.match(/href=["']([^"']*)["']/i);
          
          if (hrefMatch) {
            let href = hrefMatch[1];
            
            // Convert relative URLs to absolute URLs
            try {
              if (href.startsWith('//')) {
                href = new URL(baseUrl).protocol + href;
              } else if (href.startsWith('/')) {
                href = new URL(baseUrl).origin + href;
              } else if (!href.startsWith('http')) {
                href = new URL(href, baseUrl).href;
              }

              // Fetch external CSS file with shorter timeout
              const cssController = new AbortController();
              const cssTimeoutId = setTimeout(() => cssController.abort(), 5000);

              try {
                const cssResponse = await fetch(href, {
                  headers: {
                    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
                  },
                  signal: cssController.signal
                });
                
                clearTimeout(cssTimeoutId);
                
                if (cssResponse.ok) {
                  const cssContent = await cssResponse.text();
                  // Limit CSS content size to prevent memory issues
                  const truncatedContent = cssContent.length > 100000 ? 
                    cssContent.substring(0, 100000) + '\n/* Content truncated for performance */' : 
                    cssContent;
                  
                  styles.push({
                    type: 'linked',
                    index: i,
                    href,
                    content: truncatedContent
                  });
                } else {
                  styles.push({
                    type: 'linked',
                    index: i,
                    href,
                    content: `/* Failed to fetch CSS from ${href} - ${cssResponse.status} ${cssResponse.statusText} */`
                  });
                }
              } catch (error) {
                clearTimeout(cssTimeoutId);
                styles.push({
                  type: 'linked',
                  index: i,
                  href,
                  content: `/* Failed to fetch CSS from ${href} - ${error.message} */`
                });
              }
            } catch (urlError) {
              styles.push({
                type: 'linked',
                index: i,
                href,
                content: `/* Invalid CSS URL: ${href} */`
              });
            }
          }
        }

        return styles;
      };

      // Process all extracted data
      const metadata = extractMetadata(htmlContent);
      const stats = extractStats(htmlContent);
      const cssContent = await extractCSS(htmlContent, url);

      // Calculate file sizes for analysis
      const htmlSize = new Blob([htmlContent]).size;
      const totalCssSize = cssContent.reduce((total, style) => 
        total + (style.content ? new Blob([style.content]).size : 0), 0
      );

      // Prepare final analysis response
      const analysisData = {
        url,
        timestamp: new Date().toISOString(),
        metadata,
        stats,
        html: {
          content: htmlContent.length > 50000 ? 
            htmlContent.substring(0, 50000) + '\n<!-- Content truncated for performance -->' : 
            htmlContent,
          size: htmlSize
        },
        css: {
          stylesheets: cssContent,
          totalStylesheets: cssContent.length,
          totalSize: totalCssSize
        }
      };

      return NextResponse.json(analysisData);

    } catch (fetchError) {
      clearTimeout(timeoutId);
      
      if (fetchError.name === 'AbortError') {
        return NextResponse.json(
          { error: 'Request timeout - the website took too long to respond' },
          { status: 408 }
        );
      }
      
      throw fetchError;
    }

  } catch (error) {
    console.error('Analysis error:', error);
    
    // Handle specific error types with appropriate responses
    if (error instanceof Error) {
      if (error.name === 'AbortError') {
        return NextResponse.json(
          { error: 'Request timeout - the website took too long to respond' },
          { status: 408 }
        );
      }
      
      if (error.message.includes('fetch')) {
        return NextResponse.json(
          { error: 'Failed to fetch website - please check the URL and try again' },
          { status: 400 }
        );
      }
    }

    return NextResponse.json(
      { error: 'Failed to analyze website - please try again' },
      { status: 500 }
    );
  }
}

// Handle CORS preflight requests
export async function OPTIONS() {
  return new NextResponse(null, {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}