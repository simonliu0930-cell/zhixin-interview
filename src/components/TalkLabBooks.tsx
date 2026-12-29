import { useEffect, useState } from 'react';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowUpRight, BookOpen, LoaderCircle, RefreshCw } from 'lucide-react';
import { fetchTalkLabBook, fetchTalkLabBooks } from '../lib/talkLabApi';
import { TalkLabIllustration } from './TalkLabIllustration';
import { Button } from './ui/button';

const PAGE_SIZE = 12;

interface BooksProps {
  userId?: number;
  onAuthFailure: (error: unknown) => boolean;
}


function BookDetail({ id, userId, onBack, onAuthFailure }: BooksProps & { id: number; onBack: () => void }) {
  const detail = useQuery({
    queryKey: ['talkLabBook', userId, id],
    queryFn: () => fetchTalkLabBook(id),
    gcTime: 0,
    retry: false,
  });

  const [readingHint, setReadingHint] = useState(false);
  const error = detail.error;
  useEffect(() => {
    if (error) onAuthFailure(error);
  }, [error, onAuthFailure]);

  const book = detail.data;
  return (
    <section className="tl-book-detail">
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeft />
        返回书籍列表
      </Button>
      {detail.isPending ? (
        <div className="tl-loading" role="status">
          <LoaderCircle className="tl-spin" />
          正在加载书籍简介…
        </div>
      ) : !book ? (
        <div className="tl-notice is-error" role="alert">
          暂时无法加载书籍简介
          <Button variant="outline" size="sm" onClick={() => void detail.refetch()}>
            重试
          </Button>
        </div>
      ) : (
        <article className="tl-book-info">
          <div className="tl-book-cover">
            <TalkLabIllustration cover={book.cover_image} />
          </div>
          <div>
            <h2>{book.book_name}</h2>
            {book.author && <p>{book.author}</p>}
            <h3>内容简介</h3>
            <p>{book.description?.trim() || '这本书暂未提供简介。'}</p>
            <div className="tl-book-reading">
              <Button variant="outline" size="sm" onClick={() => setReadingHint(!readingHint)}>
                <BookOpen size={15} />
                沙盒阅读提示
              </Button>
              {readingHint ? (
                <p className="tl-notice is-info" role="status">
                  沙盒演示：本书为虚构推荐书目，未接入真实在线书源，也不包含任何阅读令牌或外链。请阅读上方简介，并结合技巧课程与模拟实战练习；点击顶栏「重置演示数据」可恢复初始书单。
                </p>
              ) : null}
            </div>
          </div>
        </article>
      )}
    </section>
  );
}

/** 按当前用户分页加载精选读物，查看详情时保留已加载的书单。 */
export function TalkLabBooks({ userId, onAuthFailure }: BooksProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const books = useInfiniteQuery({
    queryKey: ['talkLabBooks', userId],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchTalkLabBooks(pageParam, PAGE_SIZE),
    getNextPageParam: (last, pages) => (last.length === PAGE_SIZE ? pages.length + 1 : undefined),
    retry: false,
    gcTime: 0,
  });
  useEffect(() => {
    if (books.error) onAuthFailure(books.error);
  }, [books.error, onAuthFailure]);

  if (selected !== null) {
    return (
      <BookDetail
        id={selected}
        userId={userId}
        onBack={() => setSelected(null)}
        onAuthFailure={onAuthFailure}
      />
    );
  }
  if (books.isPending) {
    return (
      <div className="tl-loading" role="status">
        <LoaderCircle className="tl-spin" />
        正在加载相关书籍…
      </div>
    );
  }

  const items = books.data?.pages.flat() || [];
  return (
    <section aria-label="相关书籍">
      {items.length ? (
        <div className="tl-book-grid">
          {items.map((book) => (
            <button type="button" key={book.id} className="tl-book-card" onClick={() => setSelected(book.id)}>
              <div className="tl-book-cover">
                <TalkLabIllustration cover={book.cover_image} />
              </div>
              <strong>{book.book_name}</strong>
              <span>{book.author}</span>
              <span className="tl-book-link">
                查看简介 <ArrowUpRight size={15} />
              </span>
            </button>
          ))}
        </div>
      ) : (
        !books.isError && (
          <div className="tl-empty">
            <TalkLabIllustration />
            <strong>暂无相关书籍</strong>
          </div>
        )
      )}
      {books.isError && (
        <p className="tl-notice is-error" role="alert">
          暂时无法加载书籍，请稍后重试。
        </p>
      )}
      {(books.hasNextPage || books.isError || !items.length) && (
        <div className="tl-load-more">
          <Button
            variant="outline"
            disabled={books.isFetching}
            onClick={() => (books.hasNextPage ? void books.fetchNextPage() : void books.refetch())}
          >
            <RefreshCw className={books.isFetching ? 'tl-spin' : ''} />
            {books.isError ? '重试' : books.hasNextPage ? '加载更多' : '刷新'}
          </Button>
        </div>
      )}
    </section>
  );
}
