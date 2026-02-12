import { Injectable } from '@nestjs/common';
import {
  ControlFlowGraph,
  ProgramCFG,
  CFGComparisonResult,
} from './cfg-models';

/**
 * CFG Comparator Service
 * 
 * Implements "N-Gram Edge Hashing" algorithm for comparing Control Flow Graphs.
 * 
 * Algorithm:
 * 1. Normalization: Walk through all edges and create string signatures
 * 2. fingerprint(Edge): Format = "SourceType_EdgeLabel_TargetType"
 *    - Example: "CONDITION_TRUE_STATEMENT_GROUP" or "LOOP_HEADER_FALSE_EXIT"
 *    - Ignores: Block IDs and Variable names
 * 3. Comparison using Jaccard Index:
 *    - Intersection / Union of edge signature sets
 * 
 * Refinement: Also compares Cyclomatic Complexity as a secondary weight.
 */
@Injectable()
export class CfgComparatorService {
  
  /**
   * Compare two program CFGs
   */
  compare(cfgA: ProgramCFG, cfgB: ProgramCFG): CFGComparisonResult {
    console.log('=== CFG COMPARATOR START ===');
    console.log('CFG A - Blocks:', cfgA.totalBlocks, 'Edges:', cfgA.totalEdges);
    console.log('CFG B - Blocks:', cfgB.totalBlocks, 'Edges:', cfgB.totalEdges);
    
    // Compare main flows
    const mainFlowResult = this.compareControlFlowGraphs(
      cfgA.mainFlow,
      cfgB.mainFlow
    );
    
    // Compare function flows
    const functionResults: CFGComparisonResult[] = [];
    const matchedFunctions = new Set<string>();
    
    for (const [funcNameA, funcCfgA] of cfgA.functions) {
      const funcCfgB = cfgB.functions.get(funcNameA);
      if (funcCfgB) {
        matchedFunctions.add(funcNameA);
        functionResults.push(
          this.compareControlFlowGraphs(funcCfgA, funcCfgB)
        );
      }
    }
    
    // Calculate combined scores
    let totalSimilarity = mainFlowResult.similarity;
    let totalJaccard = mainFlowResult.edgeJaccardScore;
    let totalComplexityScore = mainFlowResult.cyclomaticComplexityScore;
    let totalMatchedFingerprints = mainFlowResult.matchedFingerprints;
    let totalFingerprintsA = mainFlowResult.totalFingerprintsA;
    let totalFingerprintsB = mainFlowResult.totalFingerprintsB;
    
    for (const result of functionResults) {
      totalSimilarity += result.similarity;
      totalJaccard += result.edgeJaccardScore;
      totalComplexityScore += result.cyclomaticComplexityScore;
      totalMatchedFingerprints += result.matchedFingerprints;
      totalFingerprintsA += result.totalFingerprintsA;
      totalFingerprintsB += result.totalFingerprintsB;
    }
    
    const count = 1 + functionResults.length;
    const avgSimilarity = count > 0 ? totalSimilarity / count : 0;
    const avgJaccard = count > 0 ? totalJaccard / count : 0;
    const avgComplexityScore = count > 0 ? totalComplexityScore / count : 0;
    
    // Weighted final score: 70% Jaccard, 30% Cyclomatic Complexity
    const finalSimilarity = Math.round(
      (avgJaccard * 0.7) + (avgComplexityScore * 0.3)
    );
    
    console.log('=== CFG COMPARATOR END ===');
    console.log(`Final Similarity: ${finalSimilarity}%`);
    console.log(`Jaccard: ${(avgJaccard * 100).toFixed(1)}%, Complexity: ${(avgComplexityScore * 100).toFixed(1)}%`);
    
    return {
      similarity: finalSimilarity,
      edgeJaccardScore: Math.round(avgJaccard * 100) / 100,
      cyclomaticComplexityScore: Math.round(avgComplexityScore * 100) / 100,
      matchedFingerprints: totalMatchedFingerprints,
      totalFingerprintsA,
      totalFingerprintsB,
      details: this.generateDetails(
        mainFlowResult,
        functionResults,
        matchedFunctions,
        finalSimilarity,
        avgJaccard,
        avgComplexityScore
      ),
    };
  }

  /**
   * Compare two Control Flow Graphs using N-Gram Edge Hashing
   */
  private compareControlFlowGraphs(
    cfgA: ControlFlowGraph,
    cfgB: ControlFlowGraph
  ): CFGComparisonResult {
    // Generate edge fingerprints for both graphs
    const fingerprintsA = cfgA.generateEdgeFingerprints();
    const fingerprintsB = cfgB.generateEdgeFingerprints();
    
    // DEBUG: Log the fingerprints
    console.log('\n--- CFG Edge Fingerprints ---');
    console.log('Graph A fingerprints:', Array.from(fingerprintsA).sort());
    console.log('Graph B fingerprints:', Array.from(fingerprintsB).sort());
    console.log('Graph A edge count:', cfgA.edgeCount);
    console.log('Graph B edge count:', cfgB.edgeCount);
    
    // Calculate Jaccard Index
    const jaccardResult = this.calculateJaccardIndex(fingerprintsA, fingerprintsB);
    
    // Calculate Cyclomatic Complexity similarity
    const complexityA = cfgA.getCyclomaticComplexity();
    const complexityB = cfgB.getCyclomaticComplexity();
    const complexityScore = this.compareCyclomaticComplexity(complexityA, complexityB);
    
    // Combine scores: 70% Jaccard, 30% Cyclomatic Complexity
    const combinedScore = (jaccardResult.jaccardIndex * 0.7) + (complexityScore * 0.3);
    
    console.log(`Jaccard Index: ${jaccardResult.jaccardIndex.toFixed(3)} (Intersection: ${jaccardResult.intersection}, Union: ${jaccardResult.union})`);
    console.log(`Complexity: A=${complexityA}, B=${complexityB}, Score=${complexityScore.toFixed(3)}`);
    console.log(`Combined Score: ${combinedScore.toFixed(3)}`);
    
    return {
      similarity: Math.round(combinedScore * 100),
      edgeJaccardScore: Math.round(jaccardResult.jaccardIndex * 100) / 100,
      cyclomaticComplexityScore: Math.round(complexityScore * 100) / 100,
      matchedFingerprints: jaccardResult.intersection,
      totalFingerprintsA: jaccardResult.setASize,
      totalFingerprintsB: jaccardResult.setBSize,
      details: `Jaccard: ${(jaccardResult.jaccardIndex * 100).toFixed(1)}%, ` +
               `Complexity: ${complexityA} vs ${complexityB}`,
    };
  }

  /**
   * Calculate Jaccard Index between two sets
   * Formula: |A ∩ B| / |A ∪ B|
   * 
   * FIXED: Returns 0 when union is 0 (empty graphs should not match)
   */
  private calculateJaccardIndex(
    setA: Set<string>,
    setB: Set<string>
  ): {
    jaccardIndex: number;
    intersection: number;
    union: number;
    setASize: number;
    setBSize: number;
  } {
    const intersection = new Set<string>();
    const union = new Set<string>(setA);
    
    for (const item of setB) {
      if (setA.has(item)) {
        intersection.add(item);
      }
      union.add(item);
    }
    
    const intersectionSize = intersection.size;
    const unionSize = union.size;
    
    // FIXED: If both sets are empty, they are NOT similar (0% match)
    // If union is 0, it means both graphs have no edges - they are both trivial
    // but different code should not get 100% just because both are empty
    let jaccardIndex: number;
    if (unionSize === 0) {
      // Both graphs have no edges - return 0 unless we're comparing the same graph to itself
      // But since we know these are different files, return 0
      jaccardIndex = 0;
      console.log('WARNING: Both graphs have empty edge sets. Returning 0 similarity.');
    } else {
      jaccardIndex = intersectionSize / unionSize;
    }
    
    return {
      jaccardIndex,
      intersection: intersectionSize,
      union: unionSize,
      setASize: setA.size,
      setBSize: setB.size,
    };
  }

  /**
   * Compare Cyclomatic Complexity values
   * Returns a similarity score between 0 and 1
   */
  private compareCyclomaticComplexity(
    complexityA: number,
    complexityB: number
  ): number {
    if (complexityA === 0 && complexityB === 0) {
      return 1; // Both have no complexity - perfect match
    }
    
    if (complexityA === 0 || complexityB === 0) {
      return 0; // One has complexity, other doesn't - no match
    }
    
    // Calculate relative difference
    const maxComplexity = Math.max(complexityA, complexityB);
    const minComplexity = Math.min(complexityA, complexityB);
    
    // Similarity based on ratio of smaller to larger
    // If complexities are equal, ratio is 1 (perfect match)
    // If one is much larger, ratio approaches 0
    const ratio = minComplexity / maxComplexity;
    
    // Apply a threshold: if ratio is >= 0.5, consider it a good match
    // Scale to 0-1 range with some tolerance
    if (ratio >= 0.8) {
      return 0.9 + (ratio - 0.8) * 0.5; // 0.9 to 1.0
    } else if (ratio >= 0.5) {
      return 0.6 + (ratio - 0.5); // 0.6 to 0.9
    } else {
      return ratio * 1.2; // 0 to 0.6 (scaled up slightly)
    }
  }

  /**
   * Generate detailed comparison report
   */
  private generateDetails(
    mainFlowResult: CFGComparisonResult,
    functionResults: CFGComparisonResult[],
    matchedFunctions: Set<string>,
    finalSimilarity: number,
    avgJaccard: number,
    avgComplexityScore: number
  ): string {
    const parts: string[] = [];
    
    parts.push(`Overall Similarity: ${finalSimilarity}%`);
    parts.push(`Edge Jaccard Score: ${(avgJaccard * 100).toFixed(1)}%`);
    parts.push(`Cyclomatic Complexity Score: ${(avgComplexityScore * 100).toFixed(1)}%`);
    parts.push(`\nMain Flow:`);
    parts.push(`  - Matched Fingerprints: ${mainFlowResult.matchedFingerprints}/${mainFlowResult.totalFingerprintsA} (A), ${mainFlowResult.totalFingerprintsB} (B)`);
    parts.push(`  - Jaccard: ${(mainFlowResult.edgeJaccardScore * 100).toFixed(1)}%`);
    parts.push(`  - Complexity: ${mainFlowResult.cyclomaticComplexityScore}`);
    
    if (functionResults.length > 0) {
      parts.push(`\nFunctions Compared: ${functionResults.length}`);
      for (const funcName of matchedFunctions) {
        parts.push(`  - ${funcName}`);
      }
    }
    
    return parts.join('\n');
  }

  /**
   * Quick compare method for single CFGs
   * Useful for comparing individual functions
   */
  compareSingle(cfgA: ControlFlowGraph, cfgB: ControlFlowGraph): CFGComparisonResult {
    return this.compareControlFlowGraphs(cfgA, cfgB);
  }

  /**
   * Get detailed edge signature analysis
   * Useful for debugging and visualization
   */
  analyzeEdgeSignatures(cfg: ControlFlowGraph): {
    signatures: string[];
    complexity: number;
    blockCount: number;
    edgeCount: number;
  } {
    const fingerprints = cfg.generateEdgeFingerprints();
    
    return {
      signatures: Array.from(fingerprints).sort(),
      complexity: cfg.getCyclomaticComplexity(),
      blockCount: cfg.blockCount,
      edgeCount: cfg.edgeCount,
    };
  }
}
