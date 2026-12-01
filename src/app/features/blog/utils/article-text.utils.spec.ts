import {
  cleanEnglishDescription,
  cleanEnglishTitle,
  prepareArticleBodyHtml,
} from './article-text.utils';

describe('article-text.utils', () => {
  describe('cleanEnglishTitle', () => {
    it('cuts trailing sentence starting with "Would you like me to"', () => {
      const input =
        'POS System and Its Importance for Restaurants: A Comprehensive Guide for Restaurant Owners Would you like me to format this as a blog post, landing page, brochure, or another format?';

      expect(cleanEnglishTitle(input)).toBe(
        'POS System and Its Importance for Restaurants: A Comprehensive Guide for Restaurant Owners'
      );
    });

    it('returns trimmed title when no trailing prompt exists', () => {
      expect(cleanEnglishTitle('  POS Guide for Cafes  ')).toBe('POS Guide for Cafes');
    });

    it('returns empty string for null or undefined', () => {
      expect(cleanEnglishTitle(null)).toBe('');
      expect(cleanEnglishTitle(undefined)).toBe('');
    });
  });

  describe('cleanEnglishDescription', () => {
    it('strips leading paragraph starting with "Here\'s the full English translation"', () => {
      const input =
        "<p>Here's the full English translation of your text:</p><p><strong>In the world of restaurants</strong></p>";

      expect(cleanEnglishDescription(input)).toBe(
        '<p><strong>In the world of restaurants</strong></p>'
      );
    });

    it('strips leading plain-text line starting with "Here\'s the full English translation"', () => {
      const input = "Here's the full English translation:\n<p>Actual content</p>";

      expect(cleanEnglishDescription(input)).toBe('<p>Actual content</p>');
    });

    it('preserves content when no leading translation line exists', () => {
      const input = '<p>Regular English article body.</p>';
      expect(cleanEnglishDescription(input)).toBe(input);
    });
  });

  describe('prepareArticleBodyHtml', () => {
    it('removes empty paragraphs containing only br tags', () => {
      const input = '<p>First</p><p><br></p><h2>Heading</h2><p> <br /> </p><p>Second</p>';
      expect(prepareArticleBodyHtml(input)).toBe('<p>First</p><h2>Heading</h2><p>Second</p>');
    });

    it('decodes escaped HTML tags when the response is HTML-escaped', () => {
      const input = '&lt;p&gt;Hello&lt;/p&gt;&lt;p&gt;&lt;br&gt;&lt;/p&gt;&lt;h2&gt;Title&lt;/h2&gt;';
      expect(prepareArticleBodyHtml(input)).toBe('<p>Hello</p><h2>Title</h2>');
    });

    it('does not blanket-decode entities inside normal HTML', () => {
      const input = '<p>5 &lt; 10 &amp; 10 &gt; 5</p>';
      expect(prepareArticleBodyHtml(input)).toBe('<p>5 &lt; 10 &amp; 10 &gt; 5</p>');
    });
  });
});
