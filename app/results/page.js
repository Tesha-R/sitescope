'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ThemeToggle } from '@/components/theme-toggle';
import {
  ArrowLeft,
  Globe,
  Palette,
  Type,
  ExternalLink,
  Copy,
  Check,
  Square,
} from 'lucide-react';

export default function ResultsPage() {
  // State management for analysis data and UI states
  const [data, setData] = useState(null);
  const [colorAnalysis, setColorAnalysis] = useState(null);
  const [fontAnalysis, setFontAnalysis] = useState(null);
  const [copiedStates, setCopiedStates] = useState({});
  const router = useRouter();

  // Load analysis data from session storage on component mount
  useEffect(() => {
    const analysisData = sessionStorage.getItem('analysisData');
    if (analysisData) {
      const parsedData = JSON.parse(analysisData);
      setData(parsedData);
      analyzeCSS(parsedData);
    } else {
      // Redirect to home if no analysis data found
      router.push('/');
    }
  }, [router]);

  // Main CSS analysis function - processes all CSS content
  const analyzeCSS = (data) => {
    // Combine all CSS content from inline styles and linked stylesheets
    const allCSS = data.css.stylesheets.map((s) => s.content).join('\n');

    // Extract and deduplicate colors by type
    const backgroundColors = extractAndDeduplicateColors(allCSS, 'background');
    const textColors = extractAndDeduplicateColors(allCSS, 'text');
    const borderColors = extractAndDeduplicateColors(allCSS, 'border');
    const boxShadows = extractBoxShadows(allCSS);

    setColorAnalysis({
      backgrounds: backgroundColors.colors,
      textColors: textColors.colors,
      borderColors: borderColors.colors,
      boxShadows: boxShadows,
      totalBackgrounds: backgroundColors.totalCount,
      totalTextColors: textColors.totalCount,
      totalBorderColors: borderColors.totalCount,
    });

    // Extract typography information
    const fontFamilies = extractFontFamilies(allCSS);
    const fontSizes = extractFontSizes(allCSS);
    const fontWeights = extractFontWeights(allCSS);

    setFontAnalysis({
      families: fontFamilies,
      sizes: fontSizes,
      weights: fontWeights,
    });
  };

  // Extract colors by type and deduplicate by hex value
  const extractAndDeduplicateColors = (css, type) => {
    const colorMap = new Map();
    let totalCount = 0;

    let patterns = [];

    // Define regex patterns based on color type
    if (type === 'background') {
      patterns = [
        /background-color\s*:\s*([^;]+)/gi,
        /background\s*:\s*([^;]+)/gi,
      ];
    } else if (type === 'text') {
      patterns = [/(?:^|[^-\w])color\s*:\s*([^;]+)/gi];
    } else if (type === 'border') {
      patterns = [
        /border-color\s*:\s*([^;]+)/gi,
        /border\s*:\s*[^;]*?([#\w\(\),\s]+)(?:\s+solid|\s+dashed|\s+dotted|$)/gi,
        /border-(?:top|right|bottom|left)-color\s*:\s*([^;]+)/gi,
        /border-(?:top|right|bottom|left)\s*:\s*[^;]*?([#\w\(\),\s]+)(?:\s+solid|\s+dashed|\s+dotted|$)/gi,
      ];
    }

    // Process each pattern to find color values
    patterns.forEach((pattern) => {
      const matches = css.match(pattern) || [];
      matches.forEach((match) => {
        const colors = extractColorsFromValue(match);
        colors.forEach((color) => {
          if (isActualVisualColor(color)) {
            totalCount++;
            const normalizedHex = convertToHex(color);
            const existing = colorMap.get(normalizedHex);

            if (existing) {
              existing.count++;
            } else {
              colorMap.set(normalizedHex, {
                count: 1,
                originalColor: color,
              });
            }
          }
        });
      });
    });

    // Convert map to sorted array
    const colors = Array.from(colorMap.entries())
      .map(([hex, data]) => ({
        color: data.originalColor,
        count: data.count,
        hex,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 20); // Limit to top 20 colors

    return { colors, totalCount };
  };

  // Convert any color format to hex for deduplication
  const convertToHex = (color) => {
    color = color.toLowerCase().trim();

    // Already hex - normalize 3-digit to 6-digit
    if (color.startsWith('#')) {
      if (color.length === 4) {
        return (
          '#' + color[1] + color[1] + color[2] + color[2] + color[3] + color[3]
        );
      }
      return color;
    }

    // Named colors to hex conversion
    const namedColors = {
      white: '#ffffff',
      black: '#000000',
      red: '#ff0000',
      green: '#008000',
      blue: '#0000ff',
      yellow: '#ffff00',
      cyan: '#00ffff',
      magenta: '#ff00ff',
      gray: '#808080',
      grey: '#808080',
      orange: '#ffa500',
      purple: '#800080',
      pink: '#ffc0cb',
      brown: '#a52a2a',
      navy: '#000080',
      teal: '#008080',
      lime: '#00ff00',
      olive: '#808000',
      maroon: '#800000',
      silver: '#c0c0c0',
      aqua: '#00ffff',
      fuchsia: '#ff00ff',
    };

    if (namedColors[color]) {
      return namedColors[color];
    }

    // RGB/RGBA to hex conversion
    const rgbMatch = color.match(
      /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*[\d.]+)?\s*\)/
    );
    if (rgbMatch) {
      const r = parseInt(rgbMatch[1]);
      const g = parseInt(rgbMatch[2]);
      const b = parseInt(rgbMatch[3]);
      return (
        '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('')
      );
    }

    // HSL to hex conversion (simplified)
    const hslMatch = color.match(
      /hsla?\(\s*(\d+)\s*,\s*(\d+)%\s*,\s*(\d+)%(?:\s*,\s*[\d.]+)?\s*\)/
    );
    if (hslMatch) {
      const h = parseInt(hslMatch[1]) / 360;
      const s = parseInt(hslMatch[2]) / 100;
      const l = parseInt(hslMatch[3]) / 100;

      // HSL to RGB conversion helper
      const hue2rgb = (p, q, t) => {
        if (t < 0) t += 1;
        if (t > 1) t -= 1;
        if (t < 1 / 6) return p + (q - p) * 6 * t;
        if (t < 1 / 2) return q;
        if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
        return p;
      };

      let r, g, b;
      if (s === 0) {
        r = g = b = l; // achromatic
      } else {
        const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        const p = 2 * l - q;
        r = hue2rgb(p, q, h + 1 / 3);
        g = hue2rgb(p, q, h);
        b = hue2rgb(p, q, h - 1 / 3);
      }

      const toHex = (c) =>
        Math.round(c * 255)
          .toString(16)
          .padStart(2, '0');
      return '#' + toHex(r) + toHex(g) + toHex(b);
    }

    return color; // fallback to original
  };

  // Extract color values from CSS property values
  const extractColorsFromValue = (cssValue) => {
    const colors = [];

    // Extract the value part after the colon
    const valueMatch = cssValue.match(/:\s*([^;]+)/);
    if (!valueMatch) return colors;

    const value = valueMatch[1].trim();

    // Skip complex CSS functions that aren't simple colors
    if (
      value.includes('url(') ||
      value.includes('gradient') ||
      value.includes('calc(') ||
      value.includes('var(')
    ) {
      return colors;
    }

    // Extract different color formats using regex
    const hexMatches = value.match(/#[0-9a-f]{3,8}/gi) || [];
    colors.push(...hexMatches);

    const rgbMatches = value.match(/rgba?\([^)]+\)/gi) || [];
    colors.push(...rgbMatches);

    const hslMatches = value.match(/hsla?\([^)]+\)/gi) || [];
    colors.push(...hslMatches);

    // Extract named colors (selective list)
    const namedColorPattern =
      /\b(white|black|red|green|blue|yellow|cyan|magenta|gray|grey|orange|purple|pink|brown|navy|teal|lime|olive|maroon|silver|aqua|fuchsia)\b/gi;
    const namedMatches = value.match(namedColorPattern) || [];
    colors.push(...namedMatches);

    return colors;
  };

  // Extract box-shadow values from CSS
  const extractBoxShadows = (css) => {
    const matches = css.match(/box-shadow\s*:\s*([^;{}]+)/gi) || [];
    const shadowMap = new Map();

    matches.forEach((match) => {
      const shadowMatch = match.match(/box-shadow\s*:\s*([^;{}]+)/i);
      if (shadowMatch) {
        let shadow = shadowMatch[1].trim();

        // Clean up and normalize the shadow value
        shadow = shadow.replace(/\s+/g, ' ');

        // Filter out invalid or unwanted values
        if (
          shadow &&
          shadow !== 'none' &&
          shadow !== 'inherit' &&
          shadow !== 'initial' &&
          shadow !== 'unset' &&
          !shadow.includes('{') &&
          !shadow.includes('}') &&
          !shadow.includes('/*') &&
          shadow.length < 200
        ) {
          shadowMap.set(shadow, (shadowMap.get(shadow) || 0) + 1);
        }
      }
    });

    return Array.from(shadowMap.entries())
      .map(([shadow, count]) => ({ shadow, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);
  };

  // Extract font families, filtering out invalid values
  const extractFontFamilies = (css) => {
    const matches = css.match(/font-family\s*:\s*([^;{}]+)/gi) || [];
    const familyMap = new Map();

    matches.forEach((match) => {
      const familyMatch = match.match(/font-family\s*:\s*([^;{}]+)/i);
      if (familyMatch) {
        let family = familyMatch[1].trim();

        // Skip CSS variables and complex values
        if (
          family.includes('var(') ||
          family.includes('calc(') ||
          family.includes('{') ||
          family.includes('}') ||
          family.includes('/*') ||
          family.length > 100
        ) {
          return;
        }

        // Clean up the family value
        family = family.replace(/['"]/g, ''); // Remove quotes
        family = family.split(',')[0].trim(); // Take only the first font

        // Validate font family name
        if (
          family &&
          family !== 'inherit' &&
          family !== 'initial' &&
          family !== 'unset' &&
          family !== 'serif' &&
          family !== 'sans-serif' &&
          family !== 'monospace' &&
          family !== 'cursive' &&
          family !== 'fantasy' &&
          !family.includes('!important') &&
          !family.includes('-') &&
          !family.includes('_') &&
          !/^[a-z]+\d+/.test(family) &&
          family.length > 2 &&
          family.length < 50 &&
          /^[a-zA-Z\s]+$/.test(family)
        ) {
          family = family.trim();

          if (isValidFontFamily(family)) {
            familyMap.set(family, (familyMap.get(family) || 0) + 1);
          }
        }
      }
    });

    return Array.from(familyMap.entries())
      .map(([family, count]) => ({ family, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 15);
  };

  // Validate if a string is a legitimate font family name
  const isValidFontFamily = (family) => {
    // Common web fonts and system fonts
    const commonFonts = [
      'Arial',
      'Helvetica',
      'Times',
      'Georgia',
      'Verdana',
      'Courier',
      'Impact',
      'Comic Sans MS',
      'Trebuchet MS',
      'Arial Black',
      'Palatino',
      'Garamond',
      'Bookman',
      'Avant Garde',
      'Helvetica Neue',
      'Lucida Grande',
      'Tahoma',
      'Geneva',
      'Lucida Sans Unicode',
      'MS Sans Serif',
      'MS Serif',
      'New York',
      'Palatino Linotype',
      'Symbol',
      'Times New Roman',
      'Webdings',
      'Wingdings',
      'Roboto',
      'Open Sans',
      'Lato',
      'Montserrat',
      'Source Sans Pro',
      'Oswald',
      'Raleway',
      'PT Sans',
      'Ubuntu',
      'Nunito',
      'Playfair Display',
      'Merriweather',
      'Poppins',
      'Inter',
      'Fira Sans',
      'Noto Sans',
      'Work Sans',
      'Libre Baskerville',
      'Crimson Text',
      'Font Awesome',
      'Material Icons',
      'Ionicons',
    ];

    // Check against known fonts (case insensitive)
    if (
      commonFonts.some((font) => font.toLowerCase() === family.toLowerCase())
    ) {
      return true;
    }

    // Check if it looks like a real font name
    if (/^[A-Z][a-zA-Z\s]*$/.test(family) && family.length >= 3) {
      return true;
    }

    return false;
  };

  // Convert font sizes to pixels for sorting
  const convertSizeToPixels = (size) => {
    const value = parseFloat(size);
    if (isNaN(value)) {
      // Named size conversions
      const namedSizes = {
        'xx-small': 9,
        'x-small': 10,
        small: 13,
        medium: 16,
        large: 18,
        'x-large': 24,
        'xx-large': 32,
        smaller: 13,
        larger: 19,
      };

      return namedSizes[size.toLowerCase()] || null;
    }

    // Unit conversions to pixels
    if (size.includes('px')) return value;
    if (size.includes('em')) return value * 16;
    if (size.includes('rem')) return value * 16;
    if (size.includes('%')) return value * 0.16;
    if (size.includes('pt')) return value * 1.33;
    if (size.includes('pc')) return value * 16;
    if (size.includes('in')) return value * 96;
    if (size.includes('cm')) return value * 37.8;
    if (size.includes('mm')) return value * 3.78;
    if (size.includes('vw')) return value * 10;
    if (size.includes('vh')) return value * 7;

    return null;
  };

  // Extract font sizes and sort by pixel value
  const extractFontSizes = (css) => {
    const matches = css.match(/font-size\s*:\s*([^;{}]+)/gi) || [];
    const sizeMap = new Map();

    matches.forEach((match) => {
      const sizeMatch = match.match(/font-size\s*:\s*([^;{}]+)/i);
      if (sizeMatch) {
        let size = sizeMatch[1].trim();

        // Skip complex CSS functions
        if (
          size.includes('var(') ||
          size.includes('calc(') ||
          size.includes('clamp(') ||
          size.includes('{') ||
          size.includes('}') ||
          size.length > 50
        ) {
          return;
        }

        // Validate size format
        if (
          size &&
          size !== 'inherit' &&
          size !== 'initial' &&
          size !== 'unset' &&
          /^[\d.]+(?:px|em|rem|%|pt|pc|in|cm|mm|ex|ch|vw|vh|vmin|vmax)$|^(?:xx-small|x-small|small|medium|large|x-large|xx-large|smaller|larger)$/.test(
            size
          )
        ) {
          sizeMap.set(size, (sizeMap.get(size) || 0) + 1);
        }
      }
    });

    return Array.from(sizeMap.entries())
      .map(([size, count]) => ({
        size,
        count,
        pixelSize: convertSizeToPixels(size),
      }))
      .sort((a, b) => {
        // Sort by pixel size when available
        if (a.pixelSize && b.pixelSize) {
          return a.pixelSize - b.pixelSize;
        }
        if (a.pixelSize && !b.pixelSize) return -1;
        if (!a.pixelSize && b.pixelSize) return 1;
        return a.size.localeCompare(b.size);
      });
  };

  // Extract font weights and sort by weight order
  const extractFontWeights = (css) => {
    const matches = css.match(/font-weight\s*:\s*([^;{}]+)/gi) || [];
    const weightMap = new Map();

    matches.forEach((match) => {
      const weightMatch = match.match(/font-weight\s*:\s*([^;{}]+)/i);
      if (weightMatch) {
        let weight = weightMatch[1].trim();

        // Skip complex CSS functions
        if (
          weight.includes('var(') ||
          weight.includes('calc(') ||
          weight.includes('{') ||
          weight.includes('}') ||
          weight.length > 20
        ) {
          return;
        }

        // Validate weight values
        if (
          weight &&
          weight !== 'inherit' &&
          weight !== 'initial' &&
          weight !== 'unset' &&
          /^(?:100|200|300|400|500|600|700|800|900|normal|bold|bolder|lighter)$/.test(
            weight
          )
        ) {
          weightMap.set(weight, (weightMap.get(weight) || 0) + 1);
        }
      }
    });

    return Array.from(weightMap.entries())
      .map(([weight, count]) => ({ weight, count }))
      .sort((a, b) => {
        const weightOrder = [
          '100',
          '200',
          '300',
          '400',
          'normal',
          '500',
          '600',
          '700',
          'bold',
          '800',
          '900',
          'bolder',
          'lighter',
        ];
        const aIndex = weightOrder.indexOf(a.weight);
        const bIndex = weightOrder.indexOf(b.weight);
        if (aIndex !== -1 && bIndex !== -1) {
          return aIndex - bIndex;
        }
        return b.count - a.count;
      });
  };

  // Filter out non-visual color values
  const isActualVisualColor = (color) => {
    if (!color || color.length === 0) return false;

    color = color.toLowerCase().trim();

    // Exclude transparent and CSS keywords
    const excludedValues = [
      'transparent',
      'inherit',
      'initial',
      'unset',
      'currentcolor',
      'solid',
      'dashed',
      'dotted',
      'double',
      'groove',
      'ridge',
      'inset',
      'outset',
      'none',
      'hidden',
    ];

    if (excludedValues.includes(color)) return false;

    // Skip CSS functions and size units
    if (
      color.includes('var(') ||
      color.includes('calc(') ||
      color.includes('url(') ||
      color.includes('gradient') ||
      color.includes('image') ||
      color.includes('repeat')
    ) {
      return false;
    }

    if (
      /^\d+(?:px|em|rem|%|vh|vw|pt|pc|in|cm|mm|ex|ch|vmin|vmax)$/.test(color)
    ) {
      return false;
    }

    // Accept valid color formats
    if (/^#[0-9a-f]{3,8}$/i.test(color)) return true;
    if (
      /^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(?:\s*,\s*[\d.]+)?\s*\)$/i.test(color)
    )
      return true;
    if (
      /^hsla?\(\s*\d+\s*,\s*\d+%\s*,\s*\d+%(?:\s*,\s*[\d.]+)?\s*\)$/i.test(
        color
      )
    )
      return true;

    // Accept only actual visual named colors
    const validVisualColors = [
      'white',
      'black',
      'red',
      'green',
      'blue',
      'yellow',
      'cyan',
      'magenta',
      'gray',
      'grey',
      'orange',
      'purple',
      'pink',
      'brown',
      'navy',
      'teal',
      'lime',
      'olive',
      'maroon',
      'silver',
      'aqua',
      'fuchsia',
    ];

    return validVisualColors.includes(color);
  };

  // Get hex color for preview display
  const getColorPreview = (hex) => {
    return hex;
  };

  // Copy text to clipboard with visual feedback
  const copyToClipboard = async (text, key) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedStates((prev) => ({ ...prev, [key]: true }));
      setTimeout(() => {
        setCopiedStates((prev) => ({ ...prev, [key]: false }));
      }, 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  // Loading state while data is being processed
  if (!data) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">Loading analysis results...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-muted/20">
      {/* Sticky Header with Navigation */}
      <header className="border-b bg-background/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="flex justify-between items-center p-6 max-w-7xl mx-auto">
          <div className="flex items-center space-x-4">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => router.push('/')}
              className="flex items-center space-x-2"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </Button>
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <Globe className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="text-xl font-bold">SiteScope</span>
            </div>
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
        </div>
      </header>

      {/* Main Results Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* Page Header with Website Info */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold mb-5">
                CSS Design System Analysis
              </h1>
              <div className="space-y-2">
                <div className="flex items-center space-x-2 text-muted-foreground">
                  <ExternalLink className="w-4 h-4" />
                  <a
                    href={data.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-primary transition-colors font-medium"
                  >
                    {data.url}
                  </a>
                </div>
                {data.metadata.title && (
                  <div className="text-lg font-medium text-foreground">
                    {data.metadata.title}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Analysis Results Sections */}
        <div className="space-y-8">
          {/* Color Analysis Section */}
          {colorAnalysis && (
            <div className="space-y-6">
              {/* Background Colors Grid */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Palette className="w-5 h-5" />
                    <span className="text-4xl">Background Colors</span>
                    <Badge variant="secondary" className="text-lg">
                      {colorAnalysis.backgrounds.length} unique /{' '}
                      {colorAnalysis.totalBackgrounds} total
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-4">
                    {colorAnalysis.backgrounds.map((item, index) => (
                      <div key={index} className="space-y-2">
                        <div
                          className="w-full h-16 rounded-lg border-2 border-border shadow-sm cursor-pointer hover:scale-105 transition-transform"
                          style={{ backgroundColor: getColorPreview(item.hex) }}
                          onClick={() =>
                            copyToClipboard(item.hex, `bg-${index}`)
                          }
                          title={`Click to copy: ${item.hex}`}
                        />
                        <div className="text-center">
                          <div
                            className="text-xs font-mono text-muted-foreground truncate"
                            title={item.hex}
                          >
                            {item.hex}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {item.count}x
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Text Colors Grid */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Type className="w-5 h-5" />
                    <span className="text-4xl">Text Colors</span>
                    <Badge variant="secondary" className="text-lg">
                      {colorAnalysis.textColors.length} unique /{' '}
                      {colorAnalysis.totalTextColors} total
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-4">
                    {colorAnalysis.textColors.map((item, index) => (
                      <div key={index} className="space-y-2">
                        <div
                          className="w-full h-16 rounded-lg border-2 border-border shadow-sm cursor-pointer hover:scale-105 transition-transform flex items-center justify-center"
                          style={{ backgroundColor: '#f8f9fa' }}
                          onClick={() =>
                            copyToClipboard(item.hex, `text-${index}`)
                          }
                          title={`Click to copy: ${item.hex}`}
                        >
                          <div
                            className="text-2xl font-bold"
                            style={{ color: getColorPreview(item.hex) }}
                          >
                            Aa
                          </div>
                        </div>
                        <div className="text-center">
                          <div
                            className="text-xs font-mono text-muted-foreground truncate"
                            title={item.hex}
                          >
                            {item.hex}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {item.count}x
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Border Colors Grid (only if colors found) */}
              {colorAnalysis.borderColors.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Square className="w-5 h-5" />
                      <span className="text-4xl">Border Colors</span>
                      <Badge variant="secondary" className="text-lg">
                        {colorAnalysis.borderColors.length} unique /{' '}
                        {colorAnalysis.totalBorderColors} total
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-4">
                      {colorAnalysis.borderColors.map((item, index) => (
                        <div key={index} className="space-y-2">
                          <div
                            className="w-full h-16 rounded-lg border-4 shadow-sm cursor-pointer hover:scale-105 transition-transform"
                            style={{
                              borderColor: getColorPreview(item.hex),
                              backgroundColor: 'transparent',
                            }}
                            onClick={() =>
                              copyToClipboard(item.hex, `border-${index}`)
                            }
                            title={`Click to copy: ${item.hex}`}
                          />
                          <div className="text-center">
                            <div
                              className="text-xs font-mono text-muted-foreground truncate"
                              title={item.hex}
                            >
                              {item.hex}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {item.count}x
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Box Shadows List (only if shadows found) */}
              {colorAnalysis.boxShadows.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Square className="w-5 h-5" />
                      <span className="text-4xl">Box Shadows</span>
                      <Badge variant="secondary" className="text-lg">
                        {colorAnalysis.boxShadows.length} unique
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {colorAnalysis.boxShadows.map((item, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-4 bg-muted/30 rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
                          onClick={() =>
                            copyToClipboard(item.shadow, `shadow-${index}`)
                          }
                        >
                          <div className="flex items-center space-x-4">
                            <div
                              className="w-12 h-12 bg-background rounded-lg"
                              style={{ boxShadow: item.shadow }}
                            />
                            <div>
                              <div className="text-sm">{item.shadow}</div>
                              <div className="text-xs text-muted-foreground">
                                {item.count} usage{item.count !== 1 ? 's' : ''}
                              </div>
                            </div>
                          </div>
                          <Button variant="ghost" size="sm">
                            {copiedStates[`shadow-${index}`] ? (
                              <Check className="w-4 h-4" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </Button>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          )}

          {/* Typography Analysis Section */}
          {fontAnalysis && (
            <div className="space-y-6">
              {/* Font Families (only if families found) */}
              {fontAnalysis.families.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Type className="w-5 h-5" />
                      <span className="text-4xl">Font Families</span>
                      <Badge variant="secondary" className="text-lg">
                        {fontAnalysis.families.length} unique
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {fontAnalysis.families.map((item, index) => (
                        <div
                          key={index}
                          className="flex items-center justify-between p-4 bg-muted/30 rounded-lg cursor-pointer hover:bg-muted/50 transition-colors"
                          onClick={() =>
                            copyToClipboard(item.family, `font-${index}`)
                          }
                        >
                          <div className="flex items-center space-x-6 flex-1">
                            <div className="min-w-0 flex-1">
                              <div className="text-sm text-foreground mb-1">
                                {item.family}
                              </div>
                              <div className="text-xs text-muted-foreground">
                                {item.count} usage{item.count !== 1 ? 's' : ''}
                              </div>
                            </div>
                            <div
                              className="text-2xl font-medium text-right"
                              style={{ fontFamily: item.family }}
                            >
                              The quick brown fox jumps over the lazy dog.
                            </div>
                          </div>
                          <Button variant="ghost" size="sm" className="ml-4">
                            {copiedStates[`font-${index}`] ? (
                              <Check className="w-4 h-4" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </Button>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Font Sizes - Full Width Display */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Type className="w-5 h-5" />
                    <span className="text-4xl">Font Sizes</span>
                    <Badge variant="secondary" className="text-lg">
                      {fontAnalysis.sizes.length} unique
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {fontAnalysis.sizes.map((item, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-4 bg-muted/30 rounded-lg"
                      >
                        <div
                          className="font-medium flex-1"
                          style={{ fontSize: item.size }}
                        >
                          The quick brown fox jumps over the lazy dog.
                        </div>
                        <div className="text-right ml-6">
                          <div className="text-sm text-foreground mb-1">
                            {item.size}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {item.count} usage{item.count !== 1 ? 's' : ''}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Font Weights - Full Width Display */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-center space-x-2">
                    <span className="text-4xl">Font Weights</span>
                    <Badge variant="secondary" className="text-lg">
                      {fontAnalysis.weights.length} unique
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {fontAnalysis.weights.map((item, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between p-4 bg-muted/30 rounded-lg"
                      >
                        <div
                          className="text-lg flex-1"
                          style={{ fontWeight: item.weight }}
                        >
                          The quick brown fox jumps over the lazy dog.
                        </div>
                        <div className="text-right ml-6">
                          <div className="text-sm text-foreground mb-1">
                            {item.weight}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {item.count} usage{item.count !== 1 ? 's' : ''}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
