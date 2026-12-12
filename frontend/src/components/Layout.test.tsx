import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { Layout } from './Layout';

describe('Layout', () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
  });

  it('渲染主导航与当前页面标题', () => {
    render(
      <MemoryRouter initialEntries={['/income']}>
        <Layout>
          <div>页面内容</div>
        </Layout>
      </MemoryRouter>,
    );

    expect(screen.getAllByText('家庭账本').length).toBeGreaterThan(0);
    expect(screen.getByText('页面内容')).toBeInTheDocument();
    expect(screen.getAllByText('收入来源').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: '收入来源' })).toHaveClass('active');
    expect(screen.getByRole('link', { name: '主页' })).not.toHaveClass('active');
  });

  it('切换主题并写入 localStorage', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <Layout>
          <div>内容</div>
        </Layout>
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: '切换深色模式' }));

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('fl-theme')).toBe('dark');

    fireEvent.click(screen.getByRole('button', { name: '切换浅色模式' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('fl-theme')).toBe('light');
  });

  it('记住上次的主题', () => {
    localStorage.setItem('fl-theme', 'dark');

    render(
      <MemoryRouter initialEntries={['/']}>
        <Layout>
          <div>内容</div>
        </Layout>
      </MemoryRouter>,
    );

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(screen.getByRole('button', { name: '切换浅色模式' })).toBeInTheDocument();
  });
});
