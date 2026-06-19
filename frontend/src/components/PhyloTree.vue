<script setup lang="ts">
import { ref, onMounted, watch, nextTick, computed } from 'vue';
import type { PhyloNode, PhyloTreeResult } from '../types';

const props = defineProps<{
  result: PhyloTreeResult | null;
}>();

const tree = computed(() => props.result ? props.result.tree : null);

const canvasRef = ref<HTMLCanvasElement | null>(null);

function countLeaves(node: PhyloNode): number {
  if (node.children.length === 0) return 1;
  return node.children.reduce((sum, child) => sum + countLeaves(child), 0);
}

function getMaxDepth(node: PhyloNode, current = 0): number {
  if (node.children.length === 0) return current + node.branchLength;
  return Math.max(...node.children.map(c => getMaxDepth(c, current + node.branchLength)));
}

function drawTree() {
  const canvas = canvasRef.value;
  const currentTree = tree.value;
  if (!canvas || !currentTree) return;

  const width = 500;
  const height = 400;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, width, height);

  const totalLeaves = countLeaves(currentTree);
  const maxDepth = getMaxDepth(currentTree) || 1;

  const leftMargin = 30;
  const rightMargin = 140;
  const topMargin = 30;
  const bottomMargin = 30;
  const treeWidth = width - leftMargin - rightMargin;
  const treeHeight = height - topMargin - bottomMargin;

  let leafIndex = 0;
  const xScale = treeWidth / maxDepth;
  const yStep = treeHeight / Math.max(totalLeaves - 1, 1);

  // Recursive draw function
  function drawNode(node: PhyloNode, x: number, y: number): { x: number; y: number } {
    const nodeX = x + node.branchLength * xScale;

    if (node.children.length === 0) {
      // Leaf node
      const leafY = topMargin + leafIndex * yStep;
      leafIndex++;

      // Draw branch
      ctx.strokeStyle = '#6ee7b7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, leafY);
      ctx.lineTo(nodeX, leafY);
      ctx.stroke();

      // Draw leaf label
      ctx.fillStyle = '#d1d5db';
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'left';
      const label = node.name.length > 20 ? node.name.substring(0, 18) + '...' : node.name;
      ctx.fillText(label, nodeX + 8, leafY + 4);

      // Draw dot
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.arc(nodeX, leafY, 3, 0, Math.PI * 2);
      ctx.fill();

      return { x: nodeX, y: leafY };
    }

    // Internal node - draw children first
    const childPositions = node.children.map(child => drawNode(child, nodeX, y));

    // Calculate this node's Y as the midpoint of children
    const minY = Math.min(...childPositions.map(p => p.y));
    const maxY = Math.max(...childPositions.map(p => p.y));
    const nodeY = (minY + maxY) / 2;

    // Draw vertical line connecting children
    ctx.strokeStyle = '#6ee7b7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(nodeX, minY);
    ctx.lineTo(nodeX, maxY);
    ctx.stroke();

    // Draw horizontal branch to parent
    if (x > 0 || node.branchLength > 0) {
      ctx.beginPath();
      ctx.moveTo(x, nodeY);
      ctx.lineTo(nodeX, nodeY);
      ctx.stroke();
    }

    // Draw internal node dot
    ctx.fillStyle = '#a78bfa';
    ctx.beginPath();
    ctx.arc(nodeX, nodeY, 2.5, 0, Math.PI * 2);
    ctx.fill();

    return { x: nodeX, y: nodeY };
  }

  // Start drawing from root
  drawNode(currentTree, leftMargin, topMargin);

  // Title
  const algoName = props.result?.algorithm || 'Neighbor-Joining';
  ctx.fillStyle = '#9ca3af';
  ctx.font = 'bold 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`进化树 (${algoName})`, width / 2, 18);
}

onMounted(() => {
  drawTree();
});

watch(
  () => props.result,
  () => {
    nextTick(() => drawTree());
  },
  { deep: true }
);
</script>

<template>
  <div class="bg-gray-900 rounded-lg overflow-hidden">
    <div class="px-4 py-2 bg-gray-800 border-b border-gray-700 flex items-center justify-between">
      <h3 class="text-sm font-semibold text-gray-300">系统发育树</h3>
      <span v-if="result" class="text-xs text-gray-500">
        {{ result.algorithm }} 法
        <span class="text-gray-600 mx-1">|</span>
        匹配<span class="text-green-400">+{{ result.scoring.match }}</span>
        <span class="text-gray-600">/</span>
        错配<span class="text-red-400">{{ result.scoring.mismatch }}</span>
        <span class="text-gray-600">/</span>
        缺口<span class="text-yellow-400">{{ result.scoring.gap }}</span>
      </span>
      <span v-else class="text-xs text-gray-500">Neighbor-Joining 法</span>
    </div>
    <div class="p-4 flex justify-center">
      <canvas
        v-if="tree"
        ref="canvasRef"
        width="500"
        height="400"
        class="border border-gray-700 rounded"
      ></canvas>
      <div v-else class="flex items-center justify-center w-full h-64 text-gray-600 text-sm">
        请先加载序列并构建进化树
      </div>
    </div>
    <!-- Tree Construction Basis -->
    <div v-if="result" class="px-4 py-2 bg-gray-850 border-t border-gray-700 text-xs text-gray-400" style="background-color: #1a2234;">
      <p>
        <strong class="text-gray-300">构建依据：</strong>
        使用 {{ result.algorithm }} 算法构建。
        距离矩阵基于 Needleman-Wunsch 全局比对计算，得分规则为：
        匹配 +{{ result.scoring.match }}，错配 {{ result.scoring.mismatch }}，缺口 {{ result.scoring.gap }}。
        进化距离 = 1 - 序列一致性（%）。
        分支长度表示序列间的进化距离。
      </p>
    </div>
  </div>
</template>
