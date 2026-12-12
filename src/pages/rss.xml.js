import { ruta } from '../utils/ruta';
import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';

export async function GET(context) {
  const posts = (await getCollection('posts')).sort(
    (a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime()
  );
  return rss({
    title: 'Cancionero coro Parroquia de Castilleja de la Cuesta',
    description: 'Canciones de Misa y otras.',
    site: context.site,
    items: posts.map(post => ({
      title: post.data.title,
      pubDate: post.data.pubDate,
      description: post.data.description,
      link: ruta(`/posts/${post.id}/`),
    })),
    customData: `<language>es-ES</language>`,
  });
}
