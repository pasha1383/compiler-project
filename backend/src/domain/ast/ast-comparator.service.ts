import { Injectable } from '@nestjs/common';
import {
  AST,
  ASTNode,
  ASTComparisonResult,
} from './ast-nodes.model';

/**
 * LCS (Longest Common Subsequence) Result
 */
interface LCSResult {
  score: number;
  alignments: Array<{ a: number; b: number }>;
}

/**
 * AST Comparator with LCS-based Structural Matching
 * 
 * Algorithm:
 * 1. Compare node types - must match for any similarity
 * 2. Use LCS on children to find optimal alignment
 * 3. Sum scores recursively
 * 4. Normalize by total node count
 */
@Injectable()
export class RobustAstComparatorService {
  
  /**
   * Compare two ASTs using structural similarity with LCS
   */
  compare(ast1: AST, ast2: AST): ASTComparisonResult {
    console.log('=== ROBUST AST COMPARATOR START ===');
    console.log('AST 1 total nodes:', ast1.totalNodes);
    console.log('AST 2 total nodes:', ast2.totalNodes);

    // Compare the root nodes recursively
    const comparison = this.compareNodes(ast1.root, ast2.root);
    
    // Calculate final similarity using the formula:
    // Similarity = (2 * Sum of Matched Nodes Weights) / (Total Nodes in A + Total Nodes in B)
    const totalNodesA = ast1.totalNodes;
    const totalNodesB = ast2.totalNodes;
    
    let similarity: number;
    if (totalNodesA === 0 && totalNodesB === 0) {
      similarity = 100; // Both empty = identical
    } else if (totalNodesA === 0 || totalNodesB === 0) {
      similarity = 0; // One empty = completely different
    } else {
      similarity = (2 * comparison.score) / (totalNodesA + totalNodesB) * 100;
    }

    // Round to 2 decimal places
    similarity = Math.round(similarity * 100) / 100;

    console.log('Matched nodes score:', comparison.score);
    console.log('Final similarity:', similarity, '%');
    console.log('=== ROBUST AST COMPARATOR END ===');

    return {
      similarity,
      matchedNodes: comparison.score,
      totalNodesA,
      totalNodesB,
      alignmentScore: comparison.alignment,
      details: `Structural match: ${comparison.score}/${Math.max(totalNodesA, totalNodesB)} nodes. ${comparison.details}`,
    };
  }

  /**
   * Recursively compare two nodes using LCS for children alignment
   */
  private compareNodes(
    nodeA: ASTNode, 
    nodeB: ASTNode,
    depth: number = 0
  ): { score: number; alignment: number; details: string } {
    const indent = '  '.repeat(depth);
    
    // Base case: Check if types match
    if (nodeA.type !== nodeB.type) {
      console.log(`${indent}❌ Type mismatch: ${nodeA.type} vs ${nodeB.type}`);
      return { score: 0, alignment: 0, details: `Type mismatch` };
    }

    // Types match - start with score of 1 for this node
    let score = 1;
    console.log(`${indent}✓ ${nodeA.type} matches (base score: 1)`);

    // Get children
    const childrenA = nodeA.getChildren();
    const childrenB = nodeB.getChildren();

    // Compare fingerprints for additional validation
    const fpA = nodeA.fingerprint();
    const fpB = nodeB.fingerprint();
    const fingerprintMatch = fpA === fpB;
    
    if (!fingerprintMatch) {
      console.log(`${indent}  ⚠️  Fingerprint diff: ${fpA} vs ${fpB}`);
    }

    // If both have no children, return base score
    if (childrenA.length === 0 && childrenB.length === 0) {
      return { 
        score, 
        alignment: 1, 
        details: fingerprintMatch ? 'Leaf node match' : 'Structure match' 
      };
    }

    // Use LCS to find optimal alignment of children
    console.log(`${indent}  Comparing ${childrenA.length} vs ${childrenB.length} children using LCS`);
    const lcsResult = this.computeLCS(childrenA, childrenB, depth + 1);
    
    score += lcsResult.score;

    return {
      score,
      alignment: lcsResult.alignments.length / Math.max(childrenA.length, childrenB.length, 1),
      details: `Matched ${lcsResult.alignments.length}/${Math.max(childrenA.length, childrenB.length)} children`,
    };
  }

  /**
   * Compute Longest Common Subsequence for children alignment
   * This finds the optimal way to match children from both nodes
   */
  private computeLCS(
    childrenA: ASTNode[],
    childrenB: ASTNode[],
    depth: number
  ): LCSResult {
    const m = childrenA.length;
    const n = childrenB.length;

    // Create DP table
    const dp: number[][] = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));
    const comparisons: Array<Array<{ score: number; details: string }>> = 
      Array(m).fill(null).map(() => Array(n).fill(null));

    // Fill DP table
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        // Compare childrenA[i-1] with childrenB[j-1]
        const comparison = this.compareNodes(childrenA[i - 1], childrenB[j - 1], depth);
        comparisons[i - 1][j - 1] = comparison;

        if (comparison.score > 0) {
          // They match - add to LCS
          dp[i][j] = dp[i - 1][j - 1] + comparison.score;
        } else {
          // No match - take max of skipping either
          dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
        }
      }
    }

    // Backtrack to find alignments
    const alignments: Array<{ a: number; b: number }> = [];
    let i = m, j = n;
    
    while (i > 0 && j > 0) {
      const comparison = comparisons[i - 1][j - 1];
      
      if (comparison.score > 0 && dp[i][j] === dp[i - 1][j - 1] + comparison.score) {
        // This pair is part of LCS
        alignments.push({ a: i - 1, b: j - 1 });
        i--;
        j--;
      } else if (dp[i - 1][j] > dp[i][j - 1]) {
        i--;
      } else {
        j--;
      }
    }

    alignments.reverse();

    return {
      score: dp[m][n],
      alignments,
    };
  }

  /**
   * Alternative: Simple greedy alignment (faster but less accurate)
   * Use when performance is critical
   */
  compareGreedy(ast1: AST, ast2: AST): ASTComparisonResult {
    const comparison = this.compareNodesGreedy(ast1.root, ast2.root);
    
    const totalNodesA = ast1.totalNodes;
    const totalNodesB = ast2.totalNodes;
    
    let similarity: number;
    if (totalNodesA === 0 && totalNodesB === 0) {
      similarity = 100;
    } else if (totalNodesA === 0 || totalNodesB === 0) {
      similarity = 0;
    } else {
      similarity = (2 * comparison.score) / (totalNodesA + totalNodesB) * 100;
    }

    similarity = Math.round(similarity * 100) / 100;

    return {
      similarity,
      matchedNodes: comparison.score,
      totalNodesA,
      totalNodesB,
      alignmentScore: 0,
      details: `Greedy match: ${comparison.score} nodes`,
    };
  }

  /**
   * Greedy node comparison (faster alternative)
   */
  private compareNodesGreedy(nodeA: ASTNode, nodeB: ASTNode): { score: number } {
    if (nodeA.type !== nodeB.type) {
      return { score: 0 };
    }

    let score = 1;

    const childrenA = nodeA.getChildren();
    const childrenB = nodeB.getChildren();

    // Greedy: match children in order
    const minLen = Math.min(childrenA.length, childrenB.length);
    for (let i = 0; i < minLen; i++) {
      const childComparison = this.compareNodesGreedy(childrenA[i], childrenB[i]);
      score += childComparison.score;
    }

    return { score };
  }

  /**
   * Debug: Print tree structure
   */
  debugPrintTree(node: ASTNode, depth: number = 0): void {
    const indent = '  '.repeat(depth);
    console.log(`${indent}${node.type}: ${node.fingerprint()}`);
    for (const child of node.getChildren()) {
      this.debugPrintTree(child, depth + 1);
    }
  }
}
