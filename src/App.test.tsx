import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';
import { resetDbForTest } from './services/storage/db';

describe('App UI統合テスト', () => {
  beforeEach(async () => {
    await resetDbForTest();
  });

  it('タイマー±10s設定・EMOMラウンド選択肢(10〜30)・重量±2kg・セットメモ・全セット完了が動作する', async () => {
    render(<App />);

    await waitFor(() => {
      expect(screen.getByText('筋トレメモ')).toBeInTheDocument();
    });

    // 休憩タイマー待機時に -10s / +10s があり、起動中は ±15s が表示されない
    expect(screen.getByRole('button', { name: '10秒減らす' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '10秒増やす' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '10秒増やす' }));
    expect(screen.getByText('01:40')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'タイマー開始' }));
    expect(screen.queryByText('-15s')).not.toBeInTheDocument();
    expect(screen.queryByText('+15s')).not.toBeInTheDocument();
    expect(screen.queryByText('-10s')).not.toBeInTheDocument();

    // 種目を追加して重量 +2kg・セットメモ・全セット完了を検証
    fireEvent.click(screen.getByRole('button', { name: '種目を追加して記録' }));
    fireEvent.click(screen.getByText('ベンチプレス'));

    await waitFor(() => {
      expect(screen.getByRole('spinbutton', { name: '重量' })).toHaveValue(20);
    });

    fireEvent.click(screen.getByRole('button', { name: '重量を2増やす' }));
    await waitFor(() => {
      expect(screen.getByRole('spinbutton', { name: '重量' })).toHaveValue(22);
    });

    // セットメモを開いて入力
    fireEvent.click(screen.getByRole('button', { name: 'セットメモを編集' }));
    const memoInput = screen.getByPlaceholderText(/Set 1 のメモ/);
    fireEvent.change(memoInput, { target: { value: 'フォーム良好' } });
    expect(memoInput).toHaveValue('フォーム良好');

    // 一括完了ボタン
    fireEvent.click(screen.getByRole('button', { name: '全セット完了' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '全完了済' })).toBeInTheDocument();
    });

    // EMOM タブのラウンド選択肢（10, 15, 20, 25, 30）を確認
    fireEvent.click(screen.getByRole('button', { name: 'EMOM' }));
    expect(screen.getByText('EMOM モード')).toBeInTheDocument();
    for (const r of ['10R', '15R', '20R', '25R', '30R']) {
      expect(screen.getByRole('button', { name: r })).toBeInTheDocument();
    }

    // 履歴・種目・設定タブ遷移
    fireEvent.click(screen.getByRole('button', { name: '履歴' }));
    expect(screen.getByText('トレーニング履歴')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '種目' }));
    expect(screen.getByText('ベンチプレス')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '設定' }));
    expect(screen.getByText('JSON バックアップ / データ移行')).toBeInTheDocument();
  });
});
